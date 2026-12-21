import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resend } from 'resend';

export interface ApplicationReviewEmailPayload {
  applicantEmail: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  country: string;
  track: string;
  cohortName: string;
  experienceLevel: string;
  portfolioLink?: string | null;
  linkedinLink?: string | null;
  resumeUrl?: string | null;
  whyJoin?: string | null;
  referenceCode: string;
  paymentMethod: string;
  amount: number;
  currency: string;
  transactionReference: string;
}

export interface MentorApplicationReviewEmailPayload {
  mentorEmail: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  country: string;
  profession: string;
  yearsOfExperience: number;
  weeklyAvailabilityHours: number;
  portfolioLink?: string | null;
  linkedinLink?: string | null;
  resumeUrl?: string | null;
  bio?: string | null;
  referenceCode: string;
}

@Injectable()
export class EmailService {
  private resend: Resend;
  private readonly logo: Buffer;

  constructor() {
    this.resend = new Resend(process.env.RESEND_API_KEY);
    const compiledLogoPath = fileURLToPath(
      new URL('../../common/img/pn image 2.jpg', import.meta.url),
    );
    const sourceLogoPath = join(
      process.cwd(),
      'src',
      'common',
      'img',
      'pn image 2.jpg',
    );
    this.logo = readFileSync(
      existsSync(compiledLogoPath) ? compiledLogoPath : sourceLogoPath,
    );
  }

  async sendEmail(
    to: string,
    subject: string,
    html: string,
    idempotencyKey?: string,
  ) {
    try {
      const data = await this.resend.emails.send({
        from: `PN Africa <${process.env.EMAIL_FROM || 'noreply@pnafrica.com'}>`,
        to,
        subject,
        html: this.wrapEmailTemplate(html),
        attachments: [
          {
            filename: 'pn-africa-logo.jpg',
            content: this.logo,
            contentId: 'pn-africa-logo',
          },
        ],
      }, idempotencyKey ? { idempotencyKey } : undefined);
      return { success: true, data };
    } catch (error: any) {
      console.error('Email delivery error:', error);
      return { success: false, error: error.message };
    }
  }

  private applicationSubmissionEmailKey(
    referenceCode: string,
    recipient: string,
  ): string {
    return createHash('sha256')
      .update(
        `application-submission:${referenceCode}:${recipient.trim().toLowerCase()}`,
      )
      .digest('hex');
  }

  private wrapEmailTemplate(content: string): string {
    const styledContent = content.replace(
      /<h([1-6])\b([^>]*)>/gi,
      (_heading, level: string, attributes: string) => {
        const styleAttribute = attributes.match(/\sstyle="([^"]*)"/i);
        if (!styleAttribute) {
          return `<h${level}${attributes} style="color: #111827;">`;
        }

        const style = styleAttribute[1];
        const normalizedStyle = /(?:^|;)\s*color\s*:/i.test(style)
          ? style.replace(/color\s*:[^;]+;?/i, 'color: #111827;')
          : `${style.replace(/;?\s*$/, ';')} color: #111827;`;

        return `<h${level}${attributes.replace(
          styleAttribute[0],
          ` style="${normalizedStyle}"`,
        )}>`;
      },
    );

    return `<!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <style>
            body, table, td {
              font-family: Arial, Helvetica, sans-serif;
            }
            .email-card {
              color: #56616d;
              font-size: 15px;
              line-height: 1.6;
            }
            .email-card h1,
            .email-card h2,
            .email-card h3,
            .email-card h4,
            .email-card h5,
            .email-card h6 {
              color: #111827 !important;
            }
            .email-card p,
            .email-card li,
            .email-card blockquote {
              color: #56616d !important;
            }
          </style>
        </head>
        <body style="margin: 0; padding: 0; background-color: #effbfc;">
          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="width: 100%; background-color: #effbfc; background-image: linear-gradient(180deg, #00B6CE 0%, #e9f9fb 42%, #ffffff 100%);"
          >
            <tr>
              <td align="center" style="padding: 32px 16px;">
                <table
                  role="presentation"
                  width="640"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="width: 100%; max-width: 640px;"
                >
                  <tr>
                    <td align="center" style="padding: 0 16px 20px;">
                      <img
                        src="cid:pn-africa-logo"
                        width="190"
                        alt="PN Africa"
                        style="display: block; width: 190px; max-width: 100%; height: auto; border: 0;"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td
                      class="email-card"
                      style="padding: 30px 28px; background-color: #ffffff; border: 1px solid #e6eef0; border-radius: 12px; color: #56616d; font-size: 15px; line-height: 1.6;"
                    >
                      ${styledContent}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>`;
  }

  async applicantSessionSchedule(email: string, applicantName: string, mentorName: string, sessionTitle: string, formattedDate: string, meetLink: string) {
    const html = `
      <h2>Mentorship Session Confirmed</h2>
      <p>Hello ${applicantName},</p>
      <p>Your mentorship session with <strong>${mentorName}</strong> has been scheduled.</p>
      <p><strong>Session Title:</strong> ${sessionTitle}</p>
      <p><strong>Date & Time:</strong> ${formattedDate}</p>
      <p><strong>Google Meet Link:</strong> <a href="${meetLink}">${meetLink}</a></p>
    `;
    return this.sendEmail(email, `Session Confirmed - ${sessionTitle}`, html);
  }

  async mentorSessionSchedule(email: string, mentorName: string, applicantName: string, sessionTitle: string, formattedDate: string, meetLink: string) {
    const html = `
      <h2>New Mentorship Session Booked</h2>
      <p>Hello ${mentorName},</p>
      <p><strong>${applicantName}</strong> has booked a session with you.</p>
      <p><strong>Session Title:</strong> ${sessionTitle}</p>
      <p><strong>Date & Time:</strong> ${formattedDate}</p>
      <p><strong>Google Meet Link:</strong> <a href="${meetLink}">${meetLink}</a></p>
    `;
    return this.sendEmail(email, `New Session Scheduled - ${sessionTitle}`, html);
  }

  async sendVerificationEmail(email: string, firstName: string, verificationLink: string) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #111827;">Welcome to PN Africa, ${firstName}!</h2>
        <p style="color: #4b5563; font-size: 16px; line-height: 1.5;">
          Thank you for registering on the PN Africa Talent Platform. Click the button below to verify your email address and activate your account:
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${verificationLink}" 
             style="background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">
            Verify Account
          </a>
        </div>
        <p style="color: #6b7280; font-size: 13px;">
          If the button doesn't work, copy and paste this link into your browser:<br/>
          <a href="${verificationLink}" style="color: #2563eb;">${verificationLink}</a>
        </p>
      </div>
    `;
    return this.sendEmail(email, 'Verify Your Account - PN Africa', html);
  }

  async sendPaymentConfirmationEmail(email: string, firstName: string, amount: number, paymentMethod: string, reference: string, date: string, status: string) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #10b981;">Payment Successful!</h2>
        <p style="color: #4b5563; font-size: 16px;">Hello ${firstName},</p>
        <p style="color: #4b5563; font-size: 16px;">We have successfully received your payment of ₦${amount.toLocaleString()}.</p>
        <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; margin: 20px 0;">
          <p style="margin: 6px 0;"><strong>Transaction ID:</strong> ${reference}</p>
          <p style="margin: 6px 0;"><strong>Date:</strong> ${date}</p>
          <p style="margin: 6px 0;"><strong>Amount Paid:</strong> ₦${amount.toLocaleString()}</p>
          <p style="margin: 6px 0;"><strong>Payment Method:</strong> ${paymentMethod}</p>
          <p style="margin: 6px 0;"><strong>Status:</strong> ${status}</p>
        </div>
        <p style="color: #6b7280; font-size: 13px;">Thank you for being part of PN Africa.</p>
      </div>
    `;
    return this.sendEmail(email, 'Payment Receipt & Confirmation - PN Africa', html);
  }

  async sendReferralInviteEmail(recipientEmail: string, referrerName: string, referralLink: string) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #111827;">You've Been Invited to Join PN Africa!</h2>
        <p style="color: #4b5563; font-size: 16px; line-height: 1.5;">
          <strong>${referrerName}</strong> invited you to accelerate your tech career with real-world team projects and dedicated mentorship on PN Africa.
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${referralLink}" 
             style="background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">
            Accept Invitation & Apply
          </a>
        </div>
        <p style="color: #6b7280; font-size: 13px;">
          Or use this referral link:<br/>
          <a href="${referralLink}" style="color: #2563eb;">${referralLink}</a>
        </p>
      </div>
    `;
    return this.sendEmail(recipientEmail, `${referrerName} invited you to PN Africa`, html);
  }

  async sendPasswordResetEmail(email: string, token: string) {
    const html = `
      <h2>Password Reset Request</h2>
      <p>You requested a password reset. Use the token below to reset your password:</p>
      <h3>${token}</h3>
    `;
    return this.sendEmail(email, 'Password Reset - PN Africa', html);
  }

  async sendDataDeletionNotification(email: string, firstName: string) {
    const html = `
      <p>Hello ${firstName},</p>
      <p>We have received your request to delete your PN Africa account and associated data. Our admin team will process this within 48 hours.</p>
    `;
    return this.sendEmail(email, 'Data Deletion Request Received - PN Africa', html);
  }

  async sendApplicationSubmissionEmails(payload: ApplicationReviewEmailPayload) {
    const applicantName = `${payload.firstName} ${payload.lastName}`.trim();

    // 1. Confirmation Email to Applicant
    const applicantHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #2563eb;">Application Submitted Successfully!</h2>
        <p style="color: #4b5563; font-size: 16px;">Hello ${applicantName},</p>
        <p style="color: #4b5563; font-size: 16px;">
          We have received your application for <strong>${payload.track}</strong> in <strong>${payload.cohortName}</strong>.
        </p>
        <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; margin: 20px 0; text-align: center;">
          <p style="margin: 0; font-size: 14px; color: #6b7280;">Your Application Reference Code:</p>
          <p style="margin: 8px 0 0 0; font-size: 24px; font-weight: bold; color: #111827;">${payload.referenceCode}</p>
        </div>
        <p style="color: #4b5563; font-size: 14px;">
          <strong>Payment:</strong> ${payload.currency} ${payload.amount.toLocaleString()} via ${payload.paymentMethod} (Ref: ${payload.transactionReference})
        </p>
        <p style="color: #6b7280; font-size: 13px;">Keep this reference code to track your application status while our admissions team reviews your submission.</p>
      </div>
    `;
    await this.sendEmail(
      payload.applicantEmail,
      `Application Confirmation (${payload.referenceCode}) - PN Africa`,
      applicantHtml,
      this.applicationSubmissionEmailKey(
        payload.referenceCode,
        payload.applicantEmail,
      ),
    );

    // 2. Full Application + CV Email to PN-Africa Review Emails
    const reviewEmails = ['pna-report@googlegroups.com', 'projectnetworkafrica@gmail.com'];
    const cvSection = payload.resumeUrl
      ? `<p><strong>Uploaded CV / Resume:</strong> <a href="${payload.resumeUrl}" target="_blank" rel="noopener noreferrer">${payload.resumeUrl}</a></p>`
      : `<p><strong>Uploaded CV / Resume:</strong> Not provided</p>`;

    const adminHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #111827;">New Applicant Submission for Review</h2>
        <p><strong>Reference Code:</strong> ${payload.referenceCode}</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;" />
        <h3>Personal Information</h3>
        <p><strong>Full Name:</strong> ${applicantName}</p>
        <p><strong>Email:</strong> ${payload.applicantEmail}</p>
        <p><strong>Phone Number:</strong> ${payload.phoneNumber}</p>
        <p><strong>Country:</strong> ${payload.country}</p>
        <h3>Program Selection</h3>
        <p><strong>Track:</strong> ${payload.track}</p>
        <p><strong>Cohort:</strong> ${payload.cohortName}</p>
        <h3>Experience &amp; Portfolio</h3>
        <p><strong>Experience Level:</strong> ${payload.experienceLevel}</p>
        <p><strong>Portfolio Link:</strong> ${payload.portfolioLink || 'N/A'}</p>
        <p><strong>LinkedIn Profile:</strong> ${payload.linkedinLink || 'N/A'}</p>
        ${cvSection}
        <p><strong>Why do you want to join this program?</strong></p>
        <blockquote style="background: #f9fafb; padding: 12px 16px; border-left: 4px solid #2563eb; margin: 8px 0;">
          ${payload.whyJoin || 'N/A'}
        </blockquote>
        <h3>Payment Details</h3>
        <p><strong>Method:</strong> ${payload.paymentMethod}</p>
        <p><strong>Amount Paid:</strong> ${payload.currency} ${payload.amount.toLocaleString()}</p>
        <p><strong>Transaction Reference:</strong> ${payload.transactionReference}</p>
      </div>
    `;

    for (const reviewerEmail of reviewEmails) {
      await this.sendEmail(
        reviewerEmail,
        `New Application for Review: ${applicantName} (${payload.referenceCode})`,
        adminHtml,
        this.applicationSubmissionEmailKey(payload.referenceCode, reviewerEmail),
      );
    }
  }

  async sendAdminMagicLoginEmail(adminEmail: string, verificationUrl: string) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #111827;">PN Africa Admin Portal Sign-In Verification</h2>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
          A sign-in request was initiated for the PN Africa Admin Portal using <strong>${adminEmail}</strong>.
        </p>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
          For security, admin access requires direct email verification. Click the button below to verify your session and enter the Admin Dashboard:
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${verificationUrl}"
             style="background-color: #111827; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">
            Verify &amp; Enter Admin Portal
          </a>
        </div>
        <p style="color: #6b7280; font-size: 13px;">
          This verification link expires in 15 minutes and can only be used once. If you did not request this login, you can safely ignore this email.
        </p>
      </div>
    `;
    return this.sendEmail(adminEmail, 'Verify Your Admin Sign-In - PN Africa', html);
  }

  async sendMentorApplicationSubmissionEmails(payload: MentorApplicationReviewEmailPayload) {
    const mentorName = `${payload.firstName} ${payload.lastName}`.trim();

    // 1. Confirmation Email to Mentor
    const mentorHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #2563eb;">Mentor Application Submitted!</h2>
        <p style="color: #4b5563; font-size: 16px;">Hello ${mentorName},</p>
        <p style="color: #4b5563; font-size: 16px; line-height: 1.5;">
          Thank you for applying to mentor with <strong>PN Africa</strong> in the <strong>${payload.profession}</strong> track. Your application has been submitted and is currently <strong>under review</strong> by our team.
        </p>
        <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; margin: 20px 0; text-align: center;">
          <p style="margin: 0; font-size: 14px; color: #6b7280;">Your Reference Code:</p>
          <p style="margin: 8px 0 0 0; font-size: 22px; font-weight: bold; color: #111827;">${payload.referenceCode}</p>
        </div>
        <p style="color: #6b7280; font-size: 13px;">
          Once your application is approved, you will receive an acceptance email with cohort onboarding links and instructions to create your Mentor Portal account.
        </p>
      </div>
    `;
    await this.sendEmail(
      payload.mentorEmail,
      `Mentor Application Received (${payload.referenceCode}) - PN Africa`,
      mentorHtml,
    );

    // 2. Full Application + CV Email to PN-Africa Review Emails
    const reviewEmails = ['pna-report@googlegroups.com', 'projectnetworkafrica@gmail.com'];
    const cvSection = payload.resumeUrl
      ? `<p><strong>Uploaded CV / Resume:</strong> <a href="${payload.resumeUrl}" target="_blank" rel="noopener noreferrer">${payload.resumeUrl}</a></p>`
      : `<p><strong>Uploaded CV / Resume:</strong> Not provided</p>`;

    const adminHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #111827;">New Mentor Application for Review</h2>
        <p><strong>Reference Code:</strong> ${payload.referenceCode}</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;" />
        <h3>Personal &amp; Location</h3>
        <p><strong>Full Name:</strong> ${mentorName}</p>
        <p><strong>Email:</strong> ${payload.mentorEmail}</p>
        <p><strong>Phone Number:</strong> ${payload.phoneNumber}</p>
        <p><strong>Country:</strong> ${payload.country}</p>
        <h3>Mentorship Profile</h3>
        <p><strong>Profession / Track:</strong> ${payload.profession}</p>
        <p><strong>Years of Experience:</strong> ${payload.yearsOfExperience} yrs</p>
        <p><strong>Weekly Availability:</strong> ${payload.weeklyAvailabilityHours} hrs/week</p>
        <p><strong>Portfolio Link:</strong> ${payload.portfolioLink || 'N/A'}</p>
        <p><strong>LinkedIn Profile:</strong> ${payload.linkedinLink || 'N/A'}</p>
        ${cvSection}
        <p><strong>Mentor Bio / Motivation:</strong></p>
        <blockquote style="background: #f9fafb; padding: 12px 16px; border-left: 4px solid #2563eb; margin: 8px 0;">
          ${payload.bio || 'N/A'}
        </blockquote>
      </div>
    `;

    for (const reviewerEmail of reviewEmails) {
      await this.sendEmail(
        reviewerEmail,
        `New Mentor Application for Review: ${mentorName} (${payload.referenceCode})`,
        adminHtml,
      );
    }
  }

  async sendAdmissionAcceptanceEmail(
    applicantEmail: string,
    applicantName: string,
    registrationLink: string,
    options?: {
      cohortName?: string;
      cohortGroupLink?: string;
      loginLink?: string;
    },
  ) {

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #000000;">Dear, ${applicantName}!</h2>
        <h2 style="color: #000000;">Congratulations!</h2>
        <p style="color: #4b5563; font-size: 16px; line-height: 1.5;">
          We are thrilled to inform you that your application${options?.cohortName ? ` for <strong>${options.cohortName}</strong>` : ''} has been reviewed and you have been SELECTED to join PN Africa's upcoming cohort.

          This is the beginning of your journey from learning to doing from theoretical knowledge to real-world product development.
          You're about to become part of a select group of global tech professionals building live products and gaining the experience employers are looking for.
        </p>
        <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #111827;">What's Next:</h3>
          <p style="color: #4b5563; font-size: 15px;">
          <strong>
            Join WhatsApp Channel
            Official WhatsApp Group → Receive cohort updates and announcements
            Registration Closes → [Dec 24th, 2026]
            Project Kickoff  → [Jan 4th, 2026]
            Create Your Applicant Portal → Register to access your dashboard, track your progress, and connect with mentors and peers.
          </strong>
          </p>
          <p style="color: #4b5563; font-size: 15px;">
           <strong>Portal registeration page Page:
           </strong> <a href="https://www.pnafrica.com/register" style="color: #2563eb;">Create your account</a></p>
        </div>
        <p style="color: #4b5563; font-size: 14px; line-height: 1.5;">
          Join Our WhatsApp Community

          The next stage is to ensure you join our WhatsApp Channel to stay connected, receive updates,
          and be part of the cohort journey, kindly use the link below to join.

          JOIN PN AFRICA WhatsApp: https://chat.whatsapp.com/LHkYRlLty2BBAi8RZ9yU0O?s=cl&p=i&iam=2

          Important Information:

          Program Duration: 12 weeks of intensive work
          Team Composition: You'll be part of a cross-functional team (Product Manager,  Project Manager, Developers, Product Designer,  Business Analyst,  Data Analyst,  Quality Assurance Analyst, Cybersecurity Analyst)
          Deliverable: A live, functional product
          Time Commitment: 5-10 hours per week (flexible schedule)
          Industry Verticals: HealthTech, FinTech, EdTech, AgriTech, HRTech, PropTech & more

          Why PN Africa?

          This isn't another bootcamp. PN Africa is structured to give you real product development experience, the kind that employers verify and value. By the end of 12 weeks, you'll have:

          ✓ A product you built (proof of capability) ✓ Team collaboration experience (proof of working in teams) ✓ Mentor verification (industry professional validation) ✓ Employment-ready profile for IVP Africa's recruitment network

          Questions Before Joining?
          We're here to help. Reach out to us at [Projectnetworkafrica@gmail.com] or reply to this email.

          See you in the Slack group!

          P.S. This is an exclusive opportunity. Only 100 spots available per cohort. Welcome aboard!
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${registrationLink}" 
             style="background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">
            Create Your Applicant Portal
          </a>
        </div>
      </div>
    `;
    return this.sendEmail(applicantEmail, 'Congratulations! Your PN Africa Application Was Accepted', html);
  }

  async sendMentorAcceptanceEmail(
    mentorEmail: string,
    mentorName: string,
    registrationLink: string,
    options?: {
      mentorGroupLink?: string;
      loginLink?: string;
    },
  ) {
    const loginLink = options?.loginLink || 'https://www.pnafrica.com/login';
    const groupSection = options?.mentorGroupLink
      ? `<p style="color: #4b5563; font-size: 15px;"><strong>Mentors Cohort &amp; Community Group:</strong> <a href="${options.mentorGroupLink}" style="color: #2563eb;">Join Mentors Group</a></p>`
      : '';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #10b981;">Congratulations, ${mentorName}!</h2>
        <p style="color: #4b5563; font-size: 16px; line-height: 1.5;">
          Your application to join <strong>PN Africa</strong> as a Mentor has been <strong>Accepted</strong>! We are excited to welcome you to the cohort.
        </p>
        <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #111827;">Important Cohort &amp; Mentor Portal Links</h3>
          ${groupSection}
          <p style="color: #4b5563; font-size: 15px;"><strong>Create Your Mentor Portal:</strong> <a href="${registrationLink}" style="color: #2563eb;">${registrationLink}</a></p>
          <p style="color: #4b5563; font-size: 15px;"><strong>Portal Login Page:</strong> <a href="${loginLink}" style="color: #2563eb;">${loginLink}</a></p>
        </div>
        <p style="color: #4b5563; font-size: 14px; line-height: 1.5;">
          Your mentor profile details from your application are already saved. Click below to register using <strong>${mentorEmail}</strong>, choose your password, verify your email, and sign in.
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${registrationLink}" 
             style="background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">
            Create Your Mentor Portal
          </a>
        </div>
      </div>
    `;
    return this.sendEmail(mentorEmail, 'Congratulations! Your PN Africa Mentor Application Was Accepted', html);
  }

  async sendPasswordResetVerificationEmail(
    recipientEmail: string,
    recipientName: string,
    resetUrl: string,
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #111827;">Verify Your Password Reset Request</h2>
        <p style="color: #4b5563; font-size: 16px;">Hello ${recipientName || 'there'},</p>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
          We received a request to reset the password for your <strong>PN Africa</strong> portal account associated with <strong>${recipientEmail}</strong>.
        </p>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
          If you requested this password reset, click the button below to go to the password reset page and choose a new password:
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${resetUrl}"
             style="background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">
            Verify &amp; Reset Password
          </a>
        </div>
        <p style="color: #6b7280; font-size: 13px; line-height: 1.5;">
          This verification link expires in 15 minutes and can only be used once. <strong>If you did not request a password reset, you can safely ignore this email</strong>—your password will remain unchanged.
        </p>
      </div>
    `;
    return this.sendEmail(
      recipientEmail,
      'Verify Password Reset Request - PN Africa',
      html,
    );
  }

  async sendPasswordResetSuccessEmail(
    recipientEmail: string,
    recipientName: string,
    loginUrl = 'https://www.pnafrica.com/login',
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #10b981;">Password Reset Successful</h2>
        <p style="color: #4b5563; font-size: 16px;">Hello ${recipientName || 'there'},</p>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
          Your <strong>PN Africa</strong> portal password has been successfully reset. You can now sign in with your new password using the link below:
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${loginUrl}"
             style="background-color: #111827; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; display: inline-block;">
            Go to Login Page
          </a>
        </div>
        <p style="color: #6b7280; font-size: 13px;">
          Or copy and paste this link into your browser: <a href="${loginUrl}" style="color: #2563eb;">${loginUrl}</a>
        </p>
      </div>
    `;
    return this.sendEmail(
      recipientEmail,
      'Your PN Africa Password Has Been Reset',
      html,
    );
  }

  async sendIncompleteApplicationReminderEmail(
  email: string,
  firstName: string,
  currentStage: number,
  continueUrl: string,
) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px;">
      <h2 style="color: #111827;">Complete Your PN Africa Application</h2>
      <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
        Hi ${firstName || 'there'}, we noticed you started your PN Africa application (currently at <strong>Step ${currentStage} of 4</strong>) but haven't submitted it yet.
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${continueUrl}"
           style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
          Continue Application
        </a>
      </div>
      <p style="color: #6b7280; font-size: 13px;">
        If you've already completed your application, you can safely ignore this reminder.
      </p>
    </div>
  `;
  return this.sendEmail(email, 'Reminder: Complete Your PN Africa Application', html);
}

  async sendMentorContactEmail(
    email: string,
    firstName: string,
    subject: string,
    message: string,
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h3>${subject}</h3>
        <p>Hello ${firstName},</p>
        <p>${message}</p>
      </div>
    `;
    return this.sendEmail(email, `PN Africa Admin: ${subject}`, html);
  }

  async sendApplicantRejectionEmail(
    email: string,
    firstName: string,
    reason: string,
  ) {
    const html = `<p>Hello ${firstName},</p><p>Thank you for applying to PN Africa. After reviewing your application, we are unable to move forward at this time.</p><p><strong>Notes:</strong> ${reason}</p>`;
    return this.sendEmail(email, 'Application Status Update - PN Africa', html);
  }

  async sendReportReadyEmail(
    email: string,
    reportName: string,
    fileExtension: string,
  ) {
    const html = `<p>Your custom report <strong>${reportName}</strong> (${fileExtension}) is ready to download from the Admin Reports page.</p>`;
    return this.sendEmail(email, `Report Ready: ${reportName}`, html);
  }

  async sendAdminBroadcastEmail(
    email: string,
    subject: string,
    message: string,
  ) {
    const html = `<p>${message.replace(/\n/g, '<br/>')}</p>`;
    return this.sendEmail(email, subject, html);
  }

  async sendApplicantMoreInformationRequestEmail(
    email: string,
    fullName: string,
    message: string,
  ) {
    const html = `<p>Hi ${fullName},</p>
      <p>Your application is currently in the <strong>Awaiting reviews</strong> stage. Our admissions team has requested additional information to continue verification:</p>
      <blockquote>${message.replace(/\n/g, '<br/>')}</blockquote>
      <p>Please reply or update your application details at your earliest convenience.</p>`;
    return this.sendEmail(
      email,
      'Additional Information Requested — PN Africa Application',
      html,
    );
  }

  async sendApplicantReviewApprovalEmail(
    email: string,
    fullName: string,
    groupLink: string,
  ) {
    const html = `<p>Congratulations ${fullName},</p>
      <p>Your application to <strong>PN Africa</strong> has been approved! Welcome to the next stage.</p>
      <p>Cohort community link: <a href="${groupLink}">${groupLink}</a></p>`;
    return this.sendEmail(
      email,
      'Congratulations! Your PN Africa Application Has Been Approved',
      html,
    );
  }

  async sendApplicantReviewRejectionEmail(
    email: string,
    fullName: string,
    reason?: string,
  ) {
    const reasonSection = reason ? `<p>Note: ${reason}</p>` : '';
    const html = `<p>Hi ${fullName},</p>
      <p>Thank you for applying to <strong>PN Africa</strong>. After careful review, we are unable to move your application forward in this cycle.</p>
      ${reasonSection}
      <p>We encourage you to apply again in a future cohort.</p>`;
    return this.sendEmail(email, 'Update on Your PN Africa Application', html);
  }

  async sendMentorInvitationEmail(
    email: string,
    fullName: string,
    cohortName: string,
    areaOfExpertise: string,
    registrationUrl: string,
  ) {
    const html = `<p>Hi ${fullName},</p>
      <p>You have been invited to join the <strong>PN Africa Mentor Network</strong> for <strong>${cohortName}</strong> in the area of <strong>${areaOfExpertise}</strong>.</p>
      <p>Complete your mentor profile and set your availability directly using your registration link below:</p>
      <p><a href="${registrationUrl}">${registrationUrl}</a></p>`;
    return this.sendEmail(
      email,
      `Invitation to Join PN Africa Mentor Network (${cohortName})`,
      html,
    );
  }
}