import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import axios from 'axios';
import { DataSource,Repository } from 'typeorm';
import { EmailService } from '../email/email.service.js';
import {
  Application,
  PaymentTransaction,
} from './models/application.model.js';
import {
  PersonalInfoStageDto,
  ProgramSelectionStageDto,
  ExperiencePortfolioStageDto,
  InitializePaymentDto,
  VerifyPaymentDto,
  PaymentMethodEnum,
  AdmissionReviewDto,
} from './dto/application.dto.js';
import * as crypto from 'node:crypto';

export interface UploadedResumeFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

@Injectable()
export class ApplicationService {
  private supabase: SupabaseClient;

  constructor(
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
    private readonly emailService: EmailService,
    private readonly dataSource: DataSource,
  ) {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  }


  // ==========================================
  // PRICING & APPLICATION WINDOW HELPERS
  // ==========================================
  private parsePriceEnv(raw: string | undefined, fallback: number): number {
    if (!raw) return fallback;
    const cleaned = Number(String(raw).replace(/,/g, '').trim());
    return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : fallback;
  }

  private getApplicationWindowAndPricing(now = new Date()) {
    const currency = (process.env.PAYMENT_CURRENCY || 'NGN').trim();
    const earlyBirdPrice = this.parsePriceEnv(process.env.EARLY_BIRD_PRICE, 100000);
    const normalPrice = this.parsePriceEnv(process.env.NORMAL_PRICE, 150000);

    const startStr = process.env.APPLICATION_START_DATE || '2026-11-19';
    const endStr = process.env.APPLICATION_END_DATE || '2027-01-03';
    const earlyBirdDeadlineStr = process.env.EARLY_BIRD_DEADLINE || '2026-12-03';

    const startDate = new Date(`${startStr}T00:00:00.000Z`);
    const endDate = new Date(`${endStr}T23:59:59.999Z`);
    const earlyBirdDeadline = new Date(`${earlyBirdDeadlineStr}T23:59:59.999Z`);

    const hasStarted = now >= startDate;
    const hasEnded = now > endDate;
    const isOpen = hasStarted && !hasEnded;
    const isEarlyBird = now <= earlyBirdDeadline;
    const currentPrice = isEarlyBird ? earlyBirdPrice : normalPrice;

    return {
      isOpen,
      hasStarted,
      hasEnded,
      isEarlyBird,
      currency,
      currentPrice,
      earlyBirdPrice,
      normalPrice,
      applicationStartDate: startStr,
      applicationEndDate: endStr,
      earlyBirdDeadline: earlyBirdDeadlineStr,
    };
  }

  private assertApplicationIsOpen() {
    const windowInfo = this.getApplicationWindowAndPricing();
    if (!windowInfo.hasStarted) {
      throw new ForbiddenException(
        `Applications open on ${windowInfo.applicationStartDate}. Please check back when the application window opens.`,
      );
    }
    if (windowInfo.hasEnded) {
      throw new ForbiddenException(
        `Applications closed on ${windowInfo.applicationEndDate}. Payments and new applications are no longer accepted.`,
      );
    }
    return windowInfo;
  }

  getApplicationConfigStatus() {
    return this.getApplicationWindowAndPricing();
  }

  private async findApplicationByTransactionRef(txReference: string) {
    return this.applicationRepo.findOne({
      where: [
        { paymentTransactionRef: txReference },
        { referenceCode: txReference },
      ],
    });
  }

  private async persistPaymentIntent(
    applicationId: string,
    patch: {
      payment_method?: Application['paymentMethod'];
      payment_status?: Application['paymentStatus'];
      payment_transaction_ref?: string;
      reference_code?: string;
      paid_at?: Date;
    },
  ) {
    await this.applicationRepo.update(
      { id: applicationId },
      {
        paymentMethod: patch.payment_method,
        paymentStatus: patch.payment_status,
        paymentTransactionRef: patch.payment_transaction_ref,
        referenceCode: patch.reference_code,
        paidAt: patch.paid_at,
        updatedAt: new Date(),
      },
    );
  }

verifyNestugeSignature(rawBody: Buffer | string, signatureHeader?: string): boolean {
  const secret = process.env.NESTUGE_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;

  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  const provided = signatureHeader.startsWith('sha256=')
    ? signatureHeader.slice(7)
    : signatureHeader;

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

async handleNestugeWebhook(
  rawBody: Buffer,
  signatureHeader?: string,
  body?: any,
) {
  if (!this.verifyNestugeSignature(rawBody, signatureHeader)) {
    throw new UnauthorizedException('Invalid Nestuge webhook signature');
  }

  const eventName = String(body?.type || body?.event || '').toLowerCase();
  const data = body?.data || {};
  const orderId = data.metadata?.orderId;
  const applicationId = data.metadata?.applicationId;
  const webhookTxRef = data.txref;

  if (!orderId || !applicationId || !webhookTxRef) {
    throw new BadRequestException('Missing Nestuge payment identification details');
  }

  const appRepo = this.dataSource.getRepository(Application);
  const app = await appRepo.findOne({
    where: { id: applicationId, paymentOrderId: orderId },
  });

  if (!app) {
    return { received: true, matched: false };
  }

  if (eventName === 'transaction.failed') {
    if (app.paymentStatus !== 'Successful') {
      await appRepo.update(
        { id: app.id, paymentStatus: 'Pending' },
        { paymentStatus: 'Failed' },
      );
    }
    return { received: true, status: 'Failed', applicationId: app.id };
  }

  if (eventName !== 'transaction.succeeded') {
    return { received: true, ignored: true };
  }

  // 1. Server-side verification (confirm exact response envelope against live API)
  const baseUrl = process.env.NESTUGE_BASE_URL || 'https://nestuge.com/api/v1';
  const apiKey = process.env.NESTUGE_API_KEY;
  if (!apiKey) {
    throw new BadRequestException('NESTUGE_API_KEY is missing');
  }

  const verifyRes = await axios.post(
    `${baseUrl.replace(/\/$/, '')}/payments/verify`,
    { txref: webhookTxRef },
    {
      headers: {
        'x-nestuge-api': apiKey,
        'Content-Type': 'application/json',
      },
    },
  );

  const verified = verifyRes.data?.data || verifyRes.data || {};
  const verifiedStatus = String(verified.status || '').toLowerCase();
  const verifiedTxRef = verified.txref || webhookTxRef;
  const verifiedAmount = Number(verified.amount ?? data.amount);
  const verifiedCurrency = verified.currency || data.currency;
  const expectedCurrency = (process.env.PAYMENT_CURRENCY || 'NGN').trim();
  const expectedAmount = Number(app.lockedFeeAmount);

  if (
    !['success', 'successful', 'paid', 'completed'].includes(verifiedStatus) ||
    verifiedTxRef !== webhookTxRef ||
    verifiedCurrency !== expectedCurrency ||
    (Number.isFinite(expectedAmount) && expectedAmount > 0 && verifiedAmount !== expectedAmount)
  ) {
    throw new BadRequestException('Nestuge verification mismatch');
  }

  // 2. Conditional TypeORM transaction + replay table insert
  const queryRunner = this.dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  let shouldSendEmails = false;
  let finalReferenceCode = app.referenceCode;

  try {
    await queryRunner.manager
      .createQueryBuilder()
      .insert()
      .into(PaymentTransaction)
      .values({
        provider: 'Nestuge',
        providerTxRef: verifiedTxRef,
        orderId,
        applicationId: app.id,
        eventType: eventName,
        status: 'Successful',
        amount: verifiedAmount,
        currency: verifiedCurrency,
      })
      .orIgnore()
      .execute();

    finalReferenceCode =
      app.referenceCode ||
      `#PNA-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    const updateResult = await queryRunner.manager
      .createQueryBuilder()
      .update(Application)
      .set({
        paymentMethod: PaymentMethodEnum.NESTUGE,
        paymentStatus: 'Successful',
        paymentTransactionRef: verifiedTxRef,
        paidAt: app.paidAt || new Date(),
        referenceCode: finalReferenceCode,
        applicationStatus: 'Submitted',
        currentStage: 4,
      })
      .where('id = :id', { id: app.id })
      .andWhere('payment_status != :paid', { paid: 'Successful' })
      .execute();

    shouldSendEmails = (updateResult.affected ?? 0) > 0;
    await queryRunner.commitTransaction();
  } catch (err) {
    await queryRunner.rollbackTransaction();
    throw err;
  } finally {
    await queryRunner.release();
  }

  // 3. Send submission emails only after commit, and only once
  if (shouldSendEmails) {
    await this.emailService.sendApplicationSubmissionEmails({
      applicantEmail: app.email,
      firstName: app.firstName,
      lastName: app.lastName,
      phoneNumber: app.phoneNumber,
      country: app.country,
      track: app.track || 'General Track',
      cohortName: app.cohortName || 'Active Cohort',
      experienceLevel: app.experienceLevel || 'N/A',
      portfolioLink: app.portfolioLink,
      linkedinLink: app.linkedinLink,
      resumeUrl: app.resumeUrl,
      whyJoin: app.whyJoin,
      referenceCode: finalReferenceCode,
      paymentMethod: PaymentMethodEnum.NESTUGE,
      amount: verifiedAmount,
      currency: verifiedCurrency,
      transactionReference: verifiedTxRef,
    });
  }

  return {
    received: true,
    alreadyProcessed: !shouldSendEmails,
    applicationId: app.id,
    orderId,
    transactionReference: verifiedTxRef,
    referenceCode: finalReferenceCode,
    status: 'Successful',
  };
}

  // ==========================================
  // STAGE 1: PERSONAL INFORMATION
  // ==========================================
  async savePersonalInfo(dto: PersonalInfoStageDto, applicationId?: string, app?: Record<string, any>) {
    this.assertApplicationIsOpen();

    if (applicationId) {
      const pictureUrl = app?.profile_picture_url || null;
      const incomingPicture = dto.profilePictureUrl ?? dto.avatarUrl;
      const updatePayload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (incomingPicture !== undefined) {
        updatePayload.profile_picture_url = incomingPicture || null;
      }
      const { data, error } = await this.supabase
        .from('applications')
        .update({
          ...(dto.firstName !== undefined ? { first_name: dto.firstName } : {}),
          ...(dto.lastName !== undefined ? { last_name: dto.lastName } : {}),
          ...(dto.email !== undefined ? { email: dto.email } : {}),
          ...(dto.phoneNumber !== undefined ? { phone_number: dto.phoneNumber } : {}),
          ...(dto.country !== undefined ? { country: dto.country } : {}),
          current_stage: 1,
          updated_at: new Date().toISOString(),
        })
        .eq('id', applicationId)
        .select()
        .single();

      if (error) throw new BadRequestException(error.message);
      return { message: 'Personal information saved', application: data };
    }

    if (!dto.email || !dto.firstName || !dto.lastName) {
      throw new BadRequestException('First Name, Last Name, and Email are required');
    }

    const { data, error } = await this.supabase
      .from('applications')
      .insert({
        first_name: dto.firstName,
        last_name: dto.lastName,
        email: dto.email.trim().toLowerCase(),
        phone_number: dto.phoneNumber || '',
        country: dto.country || '',
        current_stage: 1,
        application_status: 'Draft',
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);
    const pictureUrl = app?.profile_picture_url || null;
    return { 
      message: 'Application draft created', 
      application: data,
      ...app,
      profilePictureUrl: pictureUrl,
      avatarUrl: pictureUrl,
    };
  }

  async uploadProfilePicture(
  file: Express.Multer.File,
  email?: string,
  applicationId?: string,
) {
  if (!file) {
    throw new BadRequestException('Profile picture file is required');
  }

  const allowedMimeTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
  ];
  if (!allowedMimeTypes.includes(file.mimetype)) {
    throw new BadRequestException(
      'Only JPEG, PNG, WEBP, and GIF images are allowed for profile pictures',
    );
  }

  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new BadRequestException('Profile picture must be 5MB or smaller');
  }

  const ext = (file.originalname.split('.').pop() || 'png').toLowerCase();
  const safeSlug = (email || 'applicant')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
  const filePath = `applicants/${safeSlug}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${ext}`;

  const { error: uploadError } = await this.supabase.storage
    .from('avatars')
    .upload(filePath, file.buffer, {
      contentType: file.mimetype,
      upsert: true,
    });

  if (uploadError) {
    throw new BadRequestException(uploadError.message);
  }

  const { data: publicUrlData } = this.supabase.storage
    .from('avatars')
    .getPublicUrl(filePath);

  const imageUrl = publicUrlData.publicUrl;

  if (applicationId) {
    await this.supabase
      .from('applications')
      .update({
        profile_picture_url: imageUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', applicationId);
  } else if (email) {
    await this.supabase
      .from('applications')
      .update({
        profile_picture_url: imageUrl,
        updated_at: new Date().toISOString(),
      })
      .ilike('email', email.trim());
  }

  return {
    url: imageUrl,
    publicUrl: imageUrl,
    profilePictureUrl: imageUrl,
  };
}

private formatApplicationResponse(app: Record<string, any>) {
  const pictureUrl = app?.profile_picture_url || null;

  return {
    ...app,
    profilePictureUrl: pictureUrl,
    avatarUrl: pictureUrl,
  };
}

  // ==========================================
  // STAGE 2: ROLE / TRACK & COHORT SELECTION
  // ==========================================
  async getStage2Options() {
    const windowInfo = this.getApplicationWindowAndPricing();

    const [{ data: tracks, error: tracksError }, { data: cohorts, error: cohortsError }] =
      await Promise.all([
        this.supabase
          .from('tracks')
          .select('id, code, label')
          .eq('is_active', true)
          .order('created_at', { ascending: true }),
        this.supabase
          .from('cohorts')
          .select('id, name, start_date, end_date')
          .order('start_date', { ascending: true }),
      ]);

    if (tracksError) throw new BadRequestException(tracksError.message);
    if (cohortsError) throw new BadRequestException(cohortsError.message);

    const pricedCohorts = (cohorts || []).map((c: any) => ({
      ...c,
      fee_amount: windowInfo.currentPrice,
      currency: windowInfo.currency,
      is_early_bird: windowInfo.isEarlyBird,
      early_bird_deadline: windowInfo.earlyBirdDeadline,
    }));

    return {
      isOpen: windowInfo.isOpen,
      pricing: {
        currency: windowInfo.currency,
        amount: windowInfo.currentPrice,
        isEarlyBird: windowInfo.isEarlyBird,
        earlyBirdPrice: windowInfo.earlyBirdPrice,
        normalPrice: windowInfo.normalPrice,
        earlyBirdDeadline: windowInfo.earlyBirdDeadline,
      },
      tracks: tracks || [],
      cohorts: pricedCohorts,
    };
  }

  async saveProgramSelection(applicationId: string, dto: ProgramSelectionStageDto) {
    this.assertApplicationIsOpen();

    const { data: currentApp, error: appErr } = await this.supabase
      .from('applications')
      .select('id, email')
      .eq('id', applicationId)
      .single();

    if (appErr || !currentApp) {
      throw new NotFoundException('Application not found');
    }

    let resolvedCohortId = dto.cohortId || null;
    if (!resolvedCohortId && dto.cohortName) {
      const { data: cohort } = await this.supabase
        .from('cohorts')
        .select('id')
        .eq('name', dto.cohortName)
        .single();
      resolvedCohortId = cohort?.id || null;
    }

    // Early validation: check if this email already applied for this specific cohort
    if (currentApp.email && resolvedCohortId) {
      const { data: existingForCohort } = await this.supabase
        .from('applications')
        .select('id, application_status, payment_status')
        .ilike('email', currentApp.email.trim())
        .eq('cohort_id', resolvedCohortId)
        .neq('id', applicationId)
        .maybeSingle();

      if (existingForCohort) {
        throw new ConflictException(
          `An application for ${currentApp.email} already exists for ${dto.cohortName || 'this cohort'}. You can apply to a different cohort using this email.`,
        );
      }
    }

    const { data, error } = await this.supabase
      .from('applications')
      .update({
        track: dto.track,
        cohort_name: dto.cohortName,
        cohort_id: resolvedCohortId,
        current_stage: 2,
        updated_at: new Date().toISOString(),
      })
      .eq('id', applicationId)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictException(
          'This email has already been used to apply for this cohort.',
        );
      }
      throw new BadRequestException(error.message);
    }

    return { message: 'Program selection saved', application: data };
  }

  // ==========================================
  // STAGE 3: EXPERIENCE & PORTFOLIO (Multipart File Upload)
  // ==========================================
  async saveExperiencePortfolio(
    applicationId: string,
    dto: ExperiencePortfolioStageDto,
    resumeFile?: UploadedResumeFile,
  ) {
    this.assertApplicationIsOpen();

    const { data: existingApp, error: fetchError } = await this.supabase
      .from('applications')
      .select('id, resume_url')
      .eq('id', applicationId)
      .single();

    if (fetchError || !existingApp) {
      throw new NotFoundException('Application not found');
    }

    let resumeUrl = existingApp.resume_url;

    if (resumeFile) {
      const sanitizedFileName = resumeFile.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${applicationId}/${Date.now()}_${sanitizedFileName}`;

      const { error: uploadError } = await this.supabase.storage
        .from('resumes')
        .upload(filePath, resumeFile.buffer, {
          contentType: resumeFile.mimetype,
          upsert: true,
        });

      if (uploadError) {
        throw new BadRequestException(`Resume upload failed: ${uploadError.message}`);
      }

      const { data: publicUrlData } = this.supabase.storage
        .from('resumes')
        .getPublicUrl(filePath);

      resumeUrl = publicUrlData.publicUrl;
    } else if (!resumeUrl) {
      throw new BadRequestException('Resume/CV file is required');
    }

    const { data, error } = await this.supabase
      .from('applications')
      .update({
        experience_level: dto.experienceLevel,
        portfolio_link: dto.portfolioLink || null,
        linkedin_link: dto.linkedinLink || null,
        resume_url: resumeUrl,
        why_join: dto.whyJoin,
        current_stage: 3,
        updated_at: new Date().toISOString(),
      })
      .eq('id', applicationId)
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);
    return { message: 'Experience & Portfolio saved', application: data };
  }

  // ==========================================
  // STAGE 4: REVIEW SUMMARY & PAYMENT
  // ==========================================
  async getStage4ReviewSummary(applicationId: string) {
    const windowInfo = this.getApplicationWindowAndPricing();

    const { data: app, error } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicationId)
      .single();

    if (error || !app) {
      throw new NotFoundException('Application not found');
    }

    return {
      isOpen: windowInfo.isOpen,
      application: app,
      feeAmount: windowInfo.currentPrice,
      currency: windowInfo.currency,
      isEarlyBird: windowInfo.isEarlyBird,
      earlyBirdDeadline: windowInfo.earlyBirdDeadline,
      paymentMethods: [
        //{
        //  id: PaymentMethodEnum.PAYSTACK,
        //  name: 'Paystack',
        //  publicKey: process.env.PAYSTACK_PUBLIC_KEY,
        //},
        {
          id: PaymentMethodEnum.NESTUGE,
          name: 'Nestuge',

        },
      ],
    };
  }

  async initializeStage4Payment(applicationId: string, dto: InitializePaymentDto) {
    const windowInfo = this.assertApplicationIsOpen();

    const { data: app, error } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicationId)
      .single();

    if (error || !app) {
      throw new NotFoundException('Application not found');
    }

    if (app.payment_status === 'Successful') {
      throw new BadRequestException('Application payment has already been completed');
    }

    // Re-check per-cohort uniqueness before payment initialization
    if (app.email && app.cohort_id) {
      const { data: duplicatePaid } = await this.supabase
        .from('applications')
        .select('id')
        .ilike('email', app.email.trim())
        .eq('cohort_id', app.cohort_id)
        .eq('payment_status', 'Successful')
        .neq('id', applicationId)
        .maybeSingle();

      if (duplicatePaid) {
        throw new ConflictException(
          'This email already has a completed application for this cohort.',
        );
      }
    }

    const feeAmount = windowInfo.currentPrice;
    const frontendUrl = process.env.FRONTEND_URL || 'https://pnafrica.com';
    const callbackUrl =
      dto.callbackUrl || `${frontendUrl}/apply/payment-callback?applicationId=${applicationId}`;
    const txRef = `PNA_${dto.paymentMethod.toUpperCase()}_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    await this.supabase
      .from('applications')
      .update({
        payment_method: dto.paymentMethod,
        payment_transaction_ref: txRef,
        current_stage: 4,
        updated_at: new Date().toISOString(),
      })
      .eq('id', applicationId);
/*
    if (dto.paymentMethod === PaymentMethodEnum.PAYSTACK) {
      try {
        const paystackRes = await axios.post(
          'https://api.paystack.co/transaction/initialize',
          {
            email: app.email,
            amount: Math.round(feeAmount * 100),
            reference: txRef,
            callback_url: callbackUrl,
            metadata: {
              applicationId: app.id,
              applicantName: `${app.first_name} ${app.last_name}`,
              track: app.track,
              cohort: app.cohort_name,
            },
          },
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
              'Content-Type': 'application/json',
            },
          },
        );

        return {
          provider: 'Paystack',
          authorizationUrl: paystackRes.data.data.authorization_url,
          accessCode: paystackRes.data.data.access_code,
          reference: paystackRes.data.data.reference,
          publicKey: process.env.PAYSTACK_PUBLIC_KEY,
          amount: feeAmount,
          currency: windowInfo.currency,
        };
      } catch (err: any) {
        throw new BadRequestException(
          `Paystack initialization failed: ${err.response?.data?.message || err.message}`,
        );
      }
    }
*/
    if (dto.paymentMethod === PaymentMethodEnum.NESTUGE) {
      // Idempotency: if already paid, do not mint a new reference or force re-checkout
      if (app.payment_status === 'Successful' && app.payment_transaction_ref) {
        return {
          provider: 'Nestuge',
          alreadyPaid: true,
          authorizationUrl: null,
          reference: app.payment_transaction_ref,
          amount: feeAmount,
          currency: windowInfo.currency,
          status: app.payment_status,
        };
      }

      // Idempotency: reuse an existing pending reference so retries don't orphan transactions
      const nestugeRef = app.payment_transaction_ref || app.reference_code || txRef;
      const redirectUrl = process.env.NESTUGE_REDIRECT_URL || callbackUrl;
      const cancelUrl = process.env.NESTUGE_CANCEL_URL || callbackUrl;
      const webhookUrl = process.env.NESTUGE_WEBHOOK_URL || '';

      // Persist payment intent before redirecting so webhooks/retries match reliably
      await this.persistPaymentIntent(app.id, {
        payment_method: PaymentMethodEnum.NESTUGE,
        payment_status: 'Pending',
        payment_transaction_ref: nestugeRef,
        reference_code: app.reference_code || nestugeRef,
      });

      const baseNestugeUrl =
        process.env.NESTUGE_CHECKOUT_URL || 'https://nestuge.com/pay/pnafrica';
      const checkoutUrl = new URL(baseNestugeUrl);
      checkoutUrl.searchParams.set('reference', nestugeRef);
      checkoutUrl.searchParams.set('applicationId', app.id);
      checkoutUrl.searchParams.set('email', app.email);
      checkoutUrl.searchParams.set('name', `${app.first_name} ${app.last_name}`.trim());
      checkoutUrl.searchParams.set('amount', String(feeAmount));
      checkoutUrl.searchParams.set('currency', windowInfo.currency);
      if (app.track) checkoutUrl.searchParams.set('track', app.track);
      if (app.cohort_name) checkoutUrl.searchParams.set('cohort', app.cohort_name);
      if (redirectUrl) checkoutUrl.searchParams.set('redirect_url', redirectUrl);
      if (cancelUrl) checkoutUrl.searchParams.set('cancel_url', cancelUrl);
      if (webhookUrl) checkoutUrl.searchParams.set('webhook_url', webhookUrl);

      return {
        provider: 'Nestuge',
        authorizationUrl: checkoutUrl.toString(),
        reference: nestugeRef,
        amount: feeAmount,
        currency: windowInfo.currency,
        redirectUrl,
        cancelUrl,
        status: 'Pending',
      };
    }

    throw new BadRequestException('Unsupported payment method');
  }

  async verifyAndSubmitApplication(applicationId: string, dto: VerifyPaymentDto) {
    const windowInfo = this.assertApplicationIsOpen();

    const { data: app, error: fetchError } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicationId)
      .single();

    if (fetchError || !app) {
      throw new NotFoundException('Application not found');
    }

    if (app.payment_status === 'Successful' && app.reference_code) {
      const paidAmount = windowInfo.currentPrice;
      const paidAt = app.paid_at || app.updated_at || new Date().toISOString();
      return {
        message: 'Application Submitted Successfully!',
        popupDetails: {
          statusMessage: 'Application Submitted!',
          cohortAppliedFor: app.cohort_name,
          track: app.track,
          referenceCode: app.reference_code,
        },
        payment: {
          amount: paidAmount,
          currency: windowInfo.currency,
          paymentMethod: app.payment_method || dto.paymentMethod,
          status: 'Successful',
          transactionReference: app.payment_transaction_ref || dto.transactionReference,
          paidAt,
        },
      };
    }
/*
    if (dto.paymentMethod === PaymentMethodEnum.PAYSTACK) {
      try {
        const verifyRes = await axios.get(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(dto.transactionReference)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            },
          },
        );

        if (verifyRes.data?.data?.status !== 'success') {
          throw new BadRequestException('Paystack payment has not been completed');
        }
      } catch (err: any) {
        throw new BadRequestException(
          `Paystack verification failed: ${err.response?.data?.message || err.message}`,
        );
      }
    }
*/
    if (dto.paymentMethod === PaymentMethodEnum.NESTUGE) {
  const productId = process.env.NESTUGE_PRODUCT_ID;
  const planId = process.env.NESTUGE_PLAN_ID;
  const apiKey = process.env.NESTUGE_API_KEY;
  const baseUrl = process.env.NESTUGE_BASE_URL;
  const feeAmount = Number(app.locked_fee_amount ?? windowInfo.currentPrice);

  if (!productId || !planId || !apiKey || !baseUrl) {
    throw new BadRequestException('Nestuge payment configuration is incomplete');
  }

  // Idempotency: if already paid, do not create a new checkout link
  if (app.payment_status === 'Successful' && app.payment_order_id) {
    return {
      provider: 'Nestuge',
      alreadyPaid: true,
      authorizationUrl: null,
      orderId: app.payment_order_id,
      reference: app.payment_order_id,
      applicationId: app.id,
      amount: Number(app.locked_fee_amount ?? feeAmount),
      currency: windowInfo.currency,
      status: app.payment_status,
    };
  }

  // Reuse existing Pending order ID so double-clicks don't orphan orders
  const orderId =
    app.payment_status === 'Pending' && app.payment_order_id
      ? app.payment_order_id
      : `PNA_ORD_${app.id.slice(0, 8)}_${Date.now()}`;

  const lockedAmount =
    app.payment_status === 'Pending' && app.locked_fee_amount != null
      ? Number(app.locked_fee_amount)
      : feeAmount;

  await this.dataSource.getRepository(Application).update(
    { id: app.id },
    {
      paymentMethod: PaymentMethodEnum.NESTUGE,
      paymentStatus: 'Pending',
      paymentOrderId: orderId,
      paymentProductId: productId,
      paymentPlanId: planId,
      lockedFeeAmount: lockedAmount,
      currentStage: 4,
    },
  );

  try {
    const response = await axios.post(
      `${baseUrl.replace(/\/$/, '')}/payment-links`,
      {
        items: [{ id: productId, plan: planId, type: 'product' }],
        form: {
          formData: {
            fullName: `${app.first_name} ${app.last_name}`.trim(),
            email: app.email.trim().toLowerCase(),
            phone: app.phone_number || '',
          },
        },
        currency: windowInfo.currency,
        redirectUrl: process.env.NESTUGE_REDIRECT_URL,
        metadata: {
          orderId,
          applicationId: app.id,
          applicantEmail: app.email.trim().toLowerCase(),
          track: app.track,
          cohortId: app.cohort_id,
          cohortName: app.cohort_name,
        },
      },
      {
        headers: {
          'x-nestuge-api': apiKey,
          'Content-Type': 'application/json',
        },
      },
    );

    const checkoutUrl = response.data?.data?.link;
    if (!checkoutUrl) {
      throw new Error('Nestuge did not return a checkout link');
    }

    return {
      provider: 'Nestuge',
      authorizationUrl: checkoutUrl,
      reference: orderId,
      orderId,
      applicationId: app.id,
      amount: lockedAmount,
      currency: windowInfo.currency,
      status: 'Pending',
    };
  } catch (err: any) {
    throw new BadRequestException(
      `Nestuge checkout initialization failed: ${
        err.response?.data?.message || err.message
      }`,
    );
  }
}

    const amountPaid = windowInfo.currentPrice;
    const paidAt = new Date().toISOString();
    const randomNum = Math.floor(10000 + Math.random() * 90000);
    const referenceCode = `#PNA-${new Date().getFullYear()}-${randomNum}`;

    const { error } = await this.supabase
      .from('applications')
      .update({
        payment_method: dto.paymentMethod,
        payment_status: 'Successful',
        payment_transaction_ref: dto.transactionReference,
        paid_at: paidAt,
        reference_code: referenceCode,
        application_status: 'Submitted',
        current_stage: 4,
        updated_at: paidAt,
      })
      .eq('id', applicationId);

    if (error) throw new BadRequestException(error.message);

    await this.emailService.sendApplicationSubmissionEmails({
      applicantEmail: app.email,
      firstName: app.first_name,
      lastName: app.last_name,
      phoneNumber: app.phone_number,
      country: app.country,
      track: app.track || 'General Track',
      cohortName: app.cohort_name || 'Active Cohort',
      experienceLevel: app.experience_level || 'N/A',
      portfolioLink: app.portfolio_link,
      linkedinLink: app.linkedin_link,
      resumeUrl: app.resume_url,
      whyJoin: app.why_join,
      referenceCode,
      paymentMethod: dto.paymentMethod,
      amount: amountPaid,
      currency: windowInfo.currency,
      transactionReference: dto.transactionReference,
    });

    return {
      message: 'Application Submitted Successfully!',
      popupDetails: {
        statusMessage: 'Application Submitted!',
        cohortAppliedFor: app.cohort_name,
        track: app.track,
        referenceCode,
      },
      payment: {
        amount: amountPaid,
        currency: windowInfo.currency,
        paymentMethod: dto.paymentMethod,
        status: 'Successful',
        transactionReference: dto.transactionReference,
        paidAt,
      },
    };
  }

  // ==========================================
  // ADMISSION REVIEW & ACCEPTANCE GATING
  // ==========================================
  async reviewAdmission(dto: AdmissionReviewDto) {
    const { data: app, error: fetchError } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', dto.applicantId)
      .single();

    if (fetchError || !app) {
      throw new NotFoundException('Application not found');
    }

    const newStatus = dto.status === 'Accepted' ? 'Accepted' : 'Rejected';

    await this.supabase
      .from('applications')
      .update({ application_status: newStatus })
      .eq('id', dto.applicantId);

    if (newStatus === 'Accepted') {
      const frontendUrl = process.env.FRONTEND_URL || 'https://pnafrica.com';
      const registrationLink = `${frontendUrl}/register?email=${encodeURIComponent(app.email)}&ref=${encodeURIComponent(app.reference_code || '')}`;

      await this.emailService.sendAdmissionAcceptanceEmail(
        app.email,
        `${app.first_name} ${app.last_name}`,
        registrationLink,
      );
    }

    return { message: `Application status updated to ${newStatus}` };
  }

  async sendIncompleteApplicationReminders() {
  const delayHours = Number(process.env.APPLICATION_REMINDER_DELAY_HOURS || 24);
  const cutoffIso = new Date(Date.now() - delayHours * 60 * 60 * 1000).toISOString();

  const { data: incompleteApps, error } = await this.supabase
    .from('applications')
    .select('id, email, first_name, current_stage, application_status, updated_at, reminder_sent_at')
    .eq('application_status', 'Draft')
    .lt('current_stage', 4)
    .lte('updated_at', cutoffIso)
    .is('reminder_sent_at', null);

  if (error || !incompleteApps?.length) {
    return { sentCount: 0 };
  }

  const frontendUrl = (process.env.FRONTEND_URL || 'https://www.pnafrica.com').replace(/\/+$/, '');
  let sentCount = 0;

  for (const app of incompleteApps) {
    if (!app.email) continue;
    const continueUrl = `${frontendUrl}/apply?email=${encodeURIComponent(app.email)}`;
    const res = await this.emailService.sendIncompleteApplicationReminderEmail(
      app.email,
      app.first_name || '',
      app.current_stage || 1,
      continueUrl,
    );
    if (res?.success) {
      sentCount += 1;
      await this.supabase
        .from('applications')
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq('id', app.id);
    }
  }

  return { sentCount };
}
}