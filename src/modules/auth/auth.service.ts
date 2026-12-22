import * as crypto from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { AdminMagicLinkExchangeDto } from './dto/admin-exchange.dto.js';
import { EmailService } from '../email/email.service.js';
import {
  AdminEmailLoginDto,
  LoginDto,
  RegisterAcceptedUserDto,
  SubmitMentorApplicationDto,
  ConfirmPasswordResetDto,
  RequestPasswordResetDto,
} from './dto/auth.dto.js';

@Injectable()
export class AuthService {
  private supabase: SupabaseClient;
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService
  ) {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  }

  async syncApplicationProfilePictureToPortal(
  profileId: string,
  email: string,
): Promise<string | null> {
  const { data: app } = await this.supabase
    .from('applications')
    .select('id, profile_picture_url')
    .ilike('email', email.trim())
    .not('profile_picture_url', 'is', null)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app?.profile_picture_url) {
    return null;
  }

  await Promise.all([
    this.supabase
      .from('applications')
      .update({ profile_id: profileId })
      .eq('id', app.id)
      .is('profile_id', null),
    this.supabase
      .from('profiles')
      .update({
        avatar_url: app.profile_picture_url,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profileId),
    this.supabase
      .from('applicant_details')
      .update({
        profile_picture_url: app.profile_picture_url,
      })
      .eq('profile_id', profileId),
  ]);

  return app.profile_picture_url;
}

  private getAllowedAdminEmails(): string[] {
    return (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  }

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  // ==========================================
  // 1. ADMIN EMAIL-ONLY LOGIN & VERIFICATION
  // ==========================================
  async requestAdminEmailLogin(dto: AdminEmailLoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const allowedAdmins = this.getAllowedAdminEmails();

    if (!allowedAdmins.includes(normalizedEmail)) {
      throw new ForbiddenException(
        'Access denied. This email is not authorized for the Admin Portal.',
      );
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const { error: insertErr } = await this.supabase
      .from('admin_login_tokens')
      .insert({
        email: normalizedEmail,
        token_hash: tokenHash,
        expires_at: expiresAt,
      });

    if (insertErr) {
      throw new BadRequestException(insertErr.message);
    }

    const backendUrl = process.env.BACKEND_URL || 'https://pna-backend.onrender.com';
    const verificationUrl = `${backendUrl}/auth/admin/verify?token=${encodeURIComponent(rawToken)}`;

    await this.emailService.sendAdminMagicLoginEmail(
      normalizedEmail,
      verificationUrl,
    );

    return {
      message:
        'A verification email has been sent to your registered admin email. Click the verification button inside the email to access the Admin Portal.',
      email: normalizedEmail,
    };
  }

  async verifyAdminMagicToken(rawToken: string) {
    if (!rawToken) {
      throw new UnauthorizedException('Missing admin verification token.');
    }

    const tokenHash = this.hashToken(rawToken.trim());
    const now = new Date();
    const nowIso = now.toISOString();

    const { data: tokenRow, error } = await this.supabase
      .from('admin_login_tokens')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error || !tokenRow) {
      this.logger.warn(`Admin verify failed: token not found`);
      throw new UnauthorizedException('Invalid admin verification link.');
    }

    if (tokenRow.used_at) {
      this.logger.warn(`Admin verify failed: token already used for ${tokenRow.email}`);
      throw new UnauthorizedException('This verification link has already been used.');
    }

    if (new Date(tokenRow.expires_at).getTime() < now.getTime()) {
      this.logger.warn(`Admin verify failed: token expired for ${tokenRow.email}`);
      throw new UnauthorizedException(
        'This verification link has expired. Please request a new sign-in email.',
      );
    }

    const normalizedEmail = tokenRow.email.trim().toLowerCase();
    const allowedAdmins = this.getAllowedAdminEmails();
    if (!allowedAdmins.includes(normalizedEmail)) {
      throw new ForbiddenException('Email is no longer authorized in ADMIN_EMAILS.');
    }

    // Mark initial magic-link token as used
    await this.supabase
      .from('admin_login_tokens')
      .update({ used_at: nowIso })
      .eq('id', tokenRow.id);

    // Ensure Admin user exists in Supabase Auth + profiles
    let { data: profile } = await this.supabase
      .from('profiles')
      .select('*')
      .ilike('email', normalizedEmail)
      .maybeSingle();

    if (!profile) {
      const { data: createdAuth, error: createErr } =
        await this.supabase.auth.admin.createUser({
          email: normalizedEmail,
          email_confirm: true,
          user_metadata: {
            first_name: 'PN Africa',
            last_name: 'Admin',
            role: 'Admin',
          },
        });

      if (createErr || !createdAuth.user) {
        throw new BadRequestException(
          createErr?.message || 'Could not provision admin profile.',
        );
      }

      // The signup trigger creates every profile as Applicant
      const { data: syncedProfile } = await this.supabase
        .from('profiles')
        .update({ role: 'Admin', updated_at: nowIso })
        .eq('id', createdAuth.user.id)
        .select('*')
        .maybeSingle();
      profile = syncedProfile;
    } else if (profile.role !== 'Admin') {
      await this.supabase
        .from('profiles')
        .update({ role: 'Admin', updated_at: nowIso })
        .eq('id', profile.id);
    }

    // Issue a short-lived (5 min), single-use exchange credential for POST /auth/admin/exchange
    const exchangeCode = crypto.randomBytes(32).toString('hex');
    const exchangeCodeHash = this.hashToken(exchangeCode);
    const exchangeExpiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();

    const { error: exchangeInsertErr } = await this.supabase
      .from('admin_login_tokens')
      .insert({
        email: normalizedEmail,
        token_hash: exchangeCodeHash,
        expires_at: exchangeExpiresAt,
      });

    if (exchangeInsertErr) {
      throw new BadRequestException(exchangeInsertErr.message);
    }

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(
      /\/+$/,
      '',
    );
    const dashboardUrl = `${frontendUrl}/admin/dashboard?token_hash=${encodeURIComponent(
      exchangeCode,
    )}&type=magiclink&email=${encodeURIComponent(normalizedEmail)}`;

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: normalizedEmail,
      action_type: 'ACCOUNT_APPROVED',
      description: `Admin ${normalizedEmail} verified via magic email link and accessed the Admin Portal`,
    });

    return {
      verified: true,
      redirectUrl: dashboardUrl,
      admin: {
        id: profile?.id,
        email: normalizedEmail,
        role: 'Admin',
      },
    };
  }

  private isAuthorizedAdminEmail(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    const rawList = process.env.ADMIN_EMAILS || '';
    const allowed = rawList
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    return allowed.includes(normalized);
  }

  /** Checks a token issued by exchangeAdminMagicLink below. Used by AdminGuard. */
  async verifyAdminToken(authorization?: string) {
    const token = authorization?.replace(/^Bearer\s+/i, '') || '';
    let payload: any;
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET,
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException();
    }

    // Re-checking the email means removing it from ADMIN_EMAILS revokes access at once, not in 7 days
    if (payload.role !== 'Admin' || !this.isAuthorizedAdminEmail(payload.email || '')) {
      throw new ForbiddenException('Admin access only');
    }
    return { id: payload.sub, email: payload.email, role: 'Admin' };
  }

  async exchangeAdminMagicLink(dto: AdminMagicLinkExchangeDto) {
    const email = dto.email.trim().toLowerCase();
    const rawToken = dto.token_hash.trim();
    let decodedToken = rawToken;

    try {
      decodedToken = decodeURIComponent(rawToken);
    } catch {
      decodedToken = rawToken;
    }

    if (!this.isAuthorizedAdminEmail(email)) {
      this.logger.warn(`Admin exchange rejected: email not in ADMIN_EMAILS (${email})`);
      throw new ForbiddenException('Email is not authorized for admin access');
    }

    const candidateHashes = Array.from(
      new Set(
        [
          this.hashToken(rawToken),
          this.hashToken(decodedToken),
          rawToken,
          decodedToken,
        ].filter(Boolean),
      ),
    );

    const now = new Date();
    const nowIso = now.toISOString();

    const { data: tokenRecord, error: tokenError } = await this.supabase
      .from('admin_login_tokens')
      .select('*')
      .ilike('email', email)
      .in('token_hash', candidateHashes)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (tokenError) {
      this.logger.error(`admin_login_tokens lookup error for ${email}: ${tokenError.message}`);
      throw new BadRequestException(tokenError.message);
    }

    let verifiedViaExchangeCode = false;

    if (tokenRecord) {
      if (tokenRecord.used_at) {
        this.logger.warn(`Admin exchange failed: credential already used for ${email}`);
        throw new UnauthorizedException(
          'Invalid or expired admin magic-link verification credential',
        );
      }

      if (new Date(tokenRecord.expires_at).getTime() < now.getTime()) {
        this.logger.warn(`Admin exchange failed: credential expired for ${email}`);
        throw new UnauthorizedException(
          'Invalid or expired admin magic-link verification credential',
        );
      }

      await this.supabase
        .from('admin_login_tokens')
        .update({ used_at: nowIso })
        .eq('id', tokenRecord.id);

      verifiedViaExchangeCode = true;
    } else if (this.supabase?.auth?.verifyOtp) {
      const otpType = (dto.type === 'magiclink' ? 'magiclink' : dto.type || 'magiclink') as any;
      const { data: otpData, error: otpError } = await this.supabase.auth.verifyOtp({
        email,
        token_hash: decodedToken,
        type: otpType,
      });

      if (otpError || !otpData?.user) {
        this.logger.warn(
          `Supabase verifyOtp failed for ${email} (type=${otpType}): ${otpError?.message || 'no user returned'}`,
        );
        throw new UnauthorizedException(
          'Invalid or expired admin magic-link verification credential',
        );
      }
    } else {
      this.logger.error('No matching tokenRecord and Supabase verifyOtp unavailable');
      throw new UnauthorizedException(
        'Invalid or expired admin magic-link verification credential',
      );
    }

    let { data: profile } = await this.supabase
      .from('profiles')
      .select('id, first_name, last_name, email, role, status')
      .ilike('email', email)
      .maybeSingle();

    if (profile && profile.role !== 'Admin') {
      throw new ForbiddenException('Account does not have Admin privileges');
    }

    if (profile) {
      await this.supabase
        .from('profiles')
        .update({ last_login_at: nowIso, updated_at: nowIso })
        .eq('id', profile.id);
    }

    const userId = profile?.id || tokenRecord?.id || email;
    const jwtSecret = process.env.JWT_SECRET;
    const rawExpiration = process.env.JWT_EXPIRATION || '7d';
    const expiresInSeconds = 60 * 60 * 24 * 7;

    if (!jwtSecret) {
      throw new InternalServerErrorException('JWT_SECRET is not configured');
    }

    const payload = {
      sub: userId,
      email,
      role: 'Admin',
      authMethod: verifiedViaExchangeCode ? 'admin_magic_link' : 'supabase_magic_link',
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: jwtSecret,
      expiresIn: rawExpiration as JwtSignOptions['expiresIn'],
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: expiresInSeconds,
      session: {
        authenticated: true,
        role: 'Admin',
        email,
        verifiedAt: nowIso,
      },
      user: {
        id: userId,
        email,
        firstName: profile?.first_name || 'Admin',
        lastName: profile?.last_name || '',
        role: 'Admin',
      },
    };
  }

  // ==========================================
  // 2. MENTOR APPLICATION SUBMISSION
  // ==========================================
  async submitMentorApplication(dto: SubmitMentorApplicationDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const referenceCode = `#PNA-MNT-${new Date().getFullYear()}-${Math.floor(
      10000 + Math.random() * 90000,
    )}`;

    const [firstName, ...otherNames] = dto.fullName.trim().split(/\s+/);
    const lastName = otherNames.join(' ');
    const isLinkedin = /(^|\.)linkedin\.com$/i.test(
      new URL(dto.linkedinOrPortfolioUrl).hostname,
    );

    const { data: saved, error } = await this.supabase
      .from('mentor_applications')
      .upsert(
        {
          first_name: firstName,
          last_name: lastName,
          email: normalizedEmail,
          phone_number: dto.whatsappNumber.trim(),
          current_role: dto.currentRole.trim(),
          years_of_experience: dto.yearsOfExperience,
          profession: dto.expertise,
          project_impact: dto.projectImpact.trim(),
          mentoring_experience: dto.mentoringExperience?.trim() || null,
          motivation: dto.motivation.trim(),
          weekly_availability_hours: dto.weeklyAvailabilityHours,
          timezone: dto.timezone.trim(),
          availability_duration: dto.availabilityDuration.trim(),
          comfortable_validating: dto.comfortableValidating,
          understands_model: dto.understandsModel,
          additional_info: dto.additionalInfo?.trim() || null,
          ready_for_responsibility: dto.readyForResponsibility,
          linkedin_link: isLinkedin ? dto.linkedinOrPortfolioUrl : null,
          portfolio_link: isLinkedin ? null : dto.linkedinOrPortfolioUrl,
          reference_code: referenceCode,
          application_status: 'Under Review',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'email' },
      )
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }

    await this.emailService.sendMentorApplicationSubmissionEmails(
      { ...dto, email: normalizedEmail },
      referenceCode,
    );

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: dto.fullName.trim(),
      action_type: 'APPLICATION_SUBMITTED',
      description: `Mentor application submitted by ${normalizedEmail} (${referenceCode})`,
    });

    return {
      message:
        'Mentor application submitted and is under review. Check your email for confirmation.',
      referenceCode,
      application: saved,
    };
  }

  // ==========================================
  // 3. STREAMLINED REGISTRATION FOR ACCEPTED APPLICANTS & MENTORS
  //    (Email + Password + Confirm Password ONLY)
  // ==========================================
  async registerAcceptedApplicantOrMentor(dto: RegisterAcceptedUserDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Password and confirm password do not match.');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();

    // Prevent admins from using public registration
    if (this.getAllowedAdminEmails().includes(normalizedEmail)) {
      throw new ForbiddenException(
        'Admin accounts cannot register here. Please use the Admin email sign-in page.',
      );
    }

    // Look up accepted Applicant application or accepted Mentor application
    const [{ data: applicantApp }, { data: mentorApp }] = await Promise.all([
      this.supabase
        .from('applications')
        .select('*')
        .ilike('email', normalizedEmail)
        .eq('application_status', 'Accepted')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      this.supabase
        .from('mentor_applications')
        .select('*')
        .ilike('email', normalizedEmail)
        .eq('application_status', 'Accepted')
        .maybeSingle(),
    ]);

    if (!applicantApp && !mentorApp) {
      throw new ForbiddenException(
        'No accepted application found for this email. Please apply first or wait for your acceptance email.',
      );
    }

    const role: 'Applicant' | 'Mentor' = mentorApp ? 'Mentor' : 'Applicant';
    const firstName = (mentorApp?.first_name || applicantApp?.first_name || '').trim();
    const lastName = (mentorApp?.last_name || applicantApp?.last_name || '').trim();

    const frontendUrl = process.env.FRONTEND_URL || 'https://www.pnafrica.com';
    const emailRedirectTo = `${frontendUrl}/login?verified=true`;

    // Sign up via Supabase Auth so Supabase sends the account verification email
    const { data: signUpData, error: signUpErr } = await this.supabase.auth.signUp({
      email: normalizedEmail,
      password: dto.password,
      options: {
        emailRedirectTo,
        data: {
          first_name: firstName,
          last_name: lastName,
          role,
        },
      },
    });

    if (signUpErr || !signUpData.user) {
      throw new BadRequestException(
        signUpErr?.message || 'Unable to register account.',
      );
    }

    const userId = signUpData.user.id;
    const nowIso = new Date().toISOString();

    // Ensure profile row has exact role and names
    await this.supabase.from('profiles').upsert(
      {
        id: userId,
        first_name: firstName,
        last_name: lastName,
        email: normalizedEmail,
        role,
        updated_at: nowIso,
      },
      { onConflict: 'id' },
    );

    if (role === 'Mentor' && mentorApp) {
      await this.supabase
        .from('mentor_applications')
        .update({ profile_id: userId, updated_at: nowIso })
        .eq('id', mentorApp.id);

      await this.supabase.from('mentors').upsert(
        {
          profile_id: userId,
          profession: mentorApp.profession,
          bio: mentorApp.bio || null,
          country: mentorApp.country || null,
          state: mentorApp.state || null,
          years_of_experience: mentorApp.years_of_experience || 1,
          weekly_availability_hours: mentorApp.weekly_availability_hours || 6,
          linkedin_url: mentorApp.linkedin_link || null,
          portfolio_url: mentorApp.portfolio_link || null,
          cv_url: mentorApp.resume_url || null,
          verification_status: 'Approved',
          is_active: true,
        },
        { onConflict: 'profile_id' },
      );
    } else if (applicantApp) {
      await this.supabase
        .from('applications')
        .update({ profile_id: userId, updated_at: nowIso })
        .eq('id', applicantApp.id);

    if (applicantApp.id && applicantApp.email) {
      await this.syncApplicationProfilePictureToPortal(
        applicantApp.profile_id || userId,
        applicantApp.email,
      )

    }

      await this.supabase.from('applicant_details').upsert(
        {
          profile_id: userId,
          profession: applicantApp.track || 'Applicant',
          cohort_id: applicantApp.cohort_id || null,
          stage: 'Onboarding',
          onboarding_at: nowIso,
          phone_number: applicantApp.phone_number || null,
          location: applicantApp.country || null,
          portfolio_link: applicantApp.portfolio_link || null,
          resume_url: applicantApp.resume_url || null,
          linkedin_link: applicantApp.linkedin_link || null,
        },
        { onConflict: 'profile_id' },
      );
    }

    const resolvedAvatar =
      applicantApp?.avatar_url ||
      applicantApp?.profile_picture_url ||
      applicantApp?.profile_picture_url ||
      null;

    return {
      message:
        'Registration successful! A verification email has been sent to your email address. Please verify your account, then log in.',
      role,
      email: normalizedEmail,
      loginUrl: `${frontendUrl}/login`,
      avatarUrl:
        applicantApp?.avatar_url ||
        applicantApp?.profile_picture_url ||
        applicantApp?.profile_picture_url ||
        null,
    };
  }

  // ==========================================
  // 4. APPLICANT & MENTOR EMAIL + PASSWORD LOGIN
  // ==========================================
  async loginUser(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();

    if (this.getAllowedAdminEmails().includes(normalizedEmail)) {
      throw new ForbiddenException(
        'Admin accounts must sign in via the Admin email verification flow.',
      );
    }

    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: dto.password,
    });

    if (error || !data.user || !data.session) {
      throw new UnauthorizedException(
        error?.message || 'Invalid email or password, or email not yet verified.',
      );
    }

    const { data: profile } = await this.supabase
      .from('profiles')
      .select('id, first_name, last_name, email, role, is_active, status')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profile && (profile.is_active === false || profile.status === 'Suspended')) {
      throw new ForbiddenException('Your account is currently suspended or inactive.');
    }

    await this.supabase
      .from('profiles')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', data.user.id);

    return {
      message: 'Login successful',
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      user: {
        id: data.user.id,
        email: data.user.email,
        firstName: profile?.first_name || '',
        lastName: profile?.last_name || '',
        role: profile?.role || 'Applicant',
      },
    };
  }

  // ==========================================
  // 5. APPLICANT & MENTOR PASSWORD RESET FLOW
  // ==========================================
  async requestPasswordReset(dto: RequestPasswordResetDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();

    if (this.getAllowedAdminEmails().includes(normalizedEmail)) {
      throw new ForbiddenException(
        'Admin accounts use email verification sign-in and do not use password reset.',
      );
    }

    const { data: profile } = await this.supabase
      .from('profiles')
      .select('id, first_name, last_name, email, role')
      .ilike('email', normalizedEmail)
      .maybeSingle();

    // Always return a generic message to avoid email enumeration if not found,
    // while sending the verification email only to registered Applicants/Mentors
    if (!profile || (profile.role !== 'Applicant' && profile.role !== 'Mentor')) {
      return {
        message:
          'If an Applicant or Mentor account exists for this email, a password reset verification email has been sent.',
      };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const { error: insertErr } = await this.supabase
      .from('password_reset_tokens')
      .insert({
        user_id: profile.id,
        email: normalizedEmail,
        token_hash: tokenHash,
        expires_at: expiresAt,
      });

    if (insertErr) {
      throw new BadRequestException(insertErr.message);
    }

    const frontendUrl = process.env.FRONTEND_URL || 'https://www.pnafrica.com';
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(
      rawToken,
    )}&email=${encodeURIComponent(normalizedEmail)}`;

    const fullName = `${profile.first_name || ''} ${profile.last_name || ''}`.trim();

    await this.emailService.sendPasswordResetVerificationEmail(
      normalizedEmail,
      fullName,
      resetUrl,
    );

    return {
      message:
        'A verification email has been sent to your registered email address. Click the button inside the email to proceed to the password reset page.',
      email: normalizedEmail,
    };
  }

  async confirmPasswordReset(dto: ConfirmPasswordResetDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Password and confirm password do not match.');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const tokenHash = this.hashToken(dto.token.trim());
    const nowIso = new Date().toISOString();

    const { data: tokenRow, error } = await this.supabase
      .from('password_reset_tokens')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error || !tokenRow) {
      throw new UnauthorizedException('Invalid password reset verification link.');
    }

    if (tokenRow.email.toLowerCase() !== normalizedEmail) {
      throw new BadRequestException(
        'The email entered does not match the password reset request.',
      );
    }

    if (tokenRow.used_at) {
      throw new UnauthorizedException(
        'This password reset link has already been used.',
      );
    }

    if (new Date(tokenRow.expires_at).getTime() < Date.now()) {
      throw new UnauthorizedException(
        'This password reset link has expired. Please request a new password reset.',
      );
    }

    // Update user's password in Supabase Auth
    const { error: updateAuthErr } =
      await this.supabase.auth.admin.updateUserById(tokenRow.user_id, {
        password: dto.password,
      });

    if (updateAuthErr) {
      throw new BadRequestException(
        updateAuthErr.message || 'Failed to update password.',
      );
    }

    // Mark token as used so it cannot be reused
    await this.supabase
      .from('password_reset_tokens')
      .update({ used_at: nowIso })
      .eq('id', tokenRow.id);

    const { data: profile } = await this.supabase
      .from('profiles')
      .select('first_name, last_name')
      .eq('id', tokenRow.user_id)
      .maybeSingle();

    const fullName = `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim();
    const loginUrl = 'https://www.pnafrica.com/login';

    await this.emailService.sendPasswordResetSuccessEmail(
      normalizedEmail,
      fullName,
      loginUrl,
    );

    return {
      message:
        'Your password has been reset successfully. A confirmation email with the login link has been sent to your email.',
      loginUrl,
    };
  }

  // src/modules/auth/auth.service.ts
  async refreshUserState(authUser: any) {
    const userId = authUser?.id || authUser?.sub;
    if (!userId) {
      throw new UnauthorizedException('Invalid or expired token.');
    }

    const { data: profile } = await this.supabase
      .from('profiles')
      .select('id, first_name, last_name, email, role, status, is_active, last_login_at')
      .eq('id', userId)
      .maybeSingle();

    if (!profile) {
      throw new NotFoundException('User profile not found.');
    }

    return {
      refreshedAt: new Date().toISOString(),
      user: {
        id: profile.id,
        email: profile.email,
        firstName: profile.first_name,
        lastName: profile.last_name,
        role: profile.role,
        status: profile.status,
        isActive: profile.is_active,
      },
    };
  }

  async logoutUser(authUser: any, authHeader?: string) {
    const userId = authUser?.id || authUser?.sub;
    const email = authUser?.email;
    const role = authUser?.role;

    if (!userId) {
      throw new UnauthorizedException('Invalid or expired token.');
    }

    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;

    // For Applicant/Mentor sessions backed by Supabase Auth, sign out the user's Supabase session
    // if a Supabase access token is present and it wasn't an Admin magic-link JWT.
    if (role !== 'Admin' && bearerToken && authUser?.authMethod !== 'admin_magic_link') {
      try {
        await this.supabase.auth.admin.signOut(bearerToken);
      } catch (err: any) {
        this.logger.warn(
          `Supabase signOut warning for user ${userId}: ${err?.message || err}`,
        );
      }
    }

    const nowIso = new Date().toISOString();

    // Update profile timestamp if profile exists
    if (email) {
      await this.supabase
        .from('profiles')
        .update({ updated_at: nowIso })
        .ilike('email', email);
    }

    // Optional: log audit entry for Admin sign-outs
    if (role === 'Admin' && email) {
      await this.supabase.from('admin_audit_logs').insert({
        actor_name: email,
        action_type: 'ACCOUNT_APPROVED', // or another valid action_type in your enum
        description: `Admin ${email} logged out of the Admin Portal`,
      });
    }

    return {
      message: 'Logged out successfully.',
      role: role || 'User',
      loggedOutAt: nowIso,
    };
  }
}