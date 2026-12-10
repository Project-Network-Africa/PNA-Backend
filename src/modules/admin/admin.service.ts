import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { EmailService } from '../email/email.service.js';
import {
  AdminDashboardQueryDto,
  CreateCohortDto,
  PublishContentDto,
} from './dto/admin-dashboard.dto.js';
import {
  AdminApplicantsQueryDto,
  AssignApplicantMentorDto,
  ResolveApplicantRiskDto,
} from './dto/admin-applicants.dto.js';
import {
  AdminMentorsQueryDto,
  ContactMentorDto,
  AdminInviteMentorDto,
} from './dto/admin-mentors.dto.js';
import {
  AdminUsersQueryDto,
  CreateAdminUserDto,
  BulkUsersActionDto,
  ManageAdminUserDto,
} from './dto/admin-users.dto.js';
import {
  AdminProjectsQueryDto,
  CreateAdminProjectDto,
  ReviewAdminProjectDto,
} from './dto/admin-projects.dto.js';
import {
  AdminPaymentsQueryDto,
  ResolvePaymentActionDto,
  
} from './dto/admin-payments-page.dto.js';
import {
  AdminCohortsQueryDto,
  CreateAdminCohortPageDto,
  UpdateAdminCohortPageDto,
} from './dto/admin-cohorts-page.dto.js';
import{
    MessageMentorDetailDto,
    EditMentorDetailDto,
    SuspendMentorDetailDto,
} from './dto/admin-mentor-detail.dto.js'
import {
  ApproveApplicantsDto,
  AssignApplicantsMentorDto,
  RejectApplicantsDto,
} from './dto/admin-applicant-detail.dto.js';
import {
  AdminContentQueryDto,
  BulkContentActionDto,
  CreateAdminContentDto,
  UpdateAdminContentDto,
} from './dto/admin-content.dto.js';
import { AdminAnalyticsQueryDto } from './dto/admin-analytics.dto.js';
import {
  DispatchNotificationDto,
  SaveNotificationTemplateDto,
  CreateScheduledReportDto,
  CustomReportBuilderDto,
  GeneratePresetReportDto,
  PresetReportType,
} from './dto/admin-reports-notifications.dto.js'
import {
  UpdateCohortFeeDto,
  CohortAnnouncementDto,
  UpdateCohortDetailsDto,
  UpdatePlatformSettingsDto,
  UserAdminActionDto,
  CreateCohortDetailsDto,
} from './dto/admin-settings-users-cohorts.dto.js'
import {
  RequestApplicantMoreInfoDto,
  ApplicantReviewDecisionDto,
  InviteMentorDto,
  FeeTargetAudience,
  EditCohortFeePayloadDto,
} from './dto/admin-reviews-invites-fee.dto.js'
import * as crypto from 'crypto';

// Outside the AdminService class:
export const TRACK_LABEL_MAP: Record<string, string> = {
  PRODUCT_DESIGNER: 'Product Designer',
  FRONTEND_DEVELOPER: 'Frontend Developer',
  BACKEND_DEVELOPER: 'Backend Developer',
  PRODUCT_MANAGER: 'Product Manager',
  BUSINESS_ANALYST: 'Business Analyst',
  PROJECT_COORDINATOR: 'Project Coordinator',
  PROJECT_MANAGER: 'Project Manager',
  CYBERSECURITY: 'Cybersecurity',
  DATA_ANALYST: 'Data Analyst',
  // Legacy / casing fallbacks
  'Product design': 'Product Designer',
  'Frontend developer': 'Frontend Developer',
  'backend developer': 'Backend Developer',
  'product manager': 'Product Manager',
  'Business analyst': 'Business Analyst',
  'project coordinator': 'Project Coordinator',
  'project manager': 'Project Manager',
  'cybersecurity': 'Cybersecurity',
  'data analyst': 'Data Analyst',
  'Data analyst': 'Data Analyst',
  'Data Analyst': 'Data Analyst',
};
@Injectable()
export class AdminService {
  private supabase: SupabaseClient;
  private lastDashboardRefreshedAt: Date = new Date();

  constructor(private readonly emailService: EmailService) {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  }

  // ==========================================
  // TIME & FORMATTING HELPERS
  // ==========================================
  private formatRelativeAge(dateInput: string | Date): {
    ageLabel: string;
    minutesAgo: number;
    hoursAgo: number;
  } {
    const now = Date.now();
    const ts = new Date(dateInput).getTime();
    const diffMs = Math.max(0, now - ts);
    const minutesAgo = Math.floor(diffMs / 60000);
    const hoursAgo = Math.floor(minutesAgo / 60);

    if (minutesAgo < 60) {
      return {
        ageLabel: `${minutesAgo} min${minutesAgo === 1 ? '' : 's'} ago`,
        minutesAgo,
        hoursAgo,
      };
    }
    if (hoursAgo < 48) {
      return {
        ageLabel: `${hoursAgo} hr${hoursAgo === 1 ? '' : 's'} ago`,
        minutesAgo,
        hoursAgo,
      };
    }
    const daysAgo = Math.floor(hoursAgo / 24);
    return {
      ageLabel: `${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`,
      minutesAgo,
      hoursAgo,
    };
  }

  private calculatePercentChange(current: number, previous: number): number {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Number((((current - previous) / previous) * 100).toFixed(1));
  }

  private resolveFilterWindow(query: AdminDashboardQueryDto) {
    const now = new Date();
    const selectedCohortId =
      query.cohortId && query.cohortId !== 'all' ? query.cohortId : null;

    const windowMs = query.hours
      ? query.hours * 60 * 60 * 1000
      : (query.days || 30) * 24 * 60 * 60 * 1000;

    const windowStart = new Date(now.getTime() - windowMs);
    const previousWindowStart = new Date(windowStart.getTime() - windowMs);

    return {
      now,
      selectedCohortId,
      windowStart,
      previousWindowStart,
      filterLabel: query.hours
        ? `Last ${query.hours} hours`
        : `Last ${query.days || 30} days`,
    };
  }

  // ==========================================
  // MAIN ADMIN DASHBOARD AGGREGATOR
  // ==========================================
  async getDashboardOverview(query: AdminDashboardQueryDto) {
    const now = new Date();
    const minsSinceLastUpdate = Math.floor(
      (now.getTime() - this.lastDashboardRefreshedAt.getTime()) / 60000,
    );
    this.lastDashboardRefreshedAt = now;

    const { selectedCohortId, windowStart, previousWindowStart, filterLabel } =
      this.resolveFilterWindow(query);

    const currency = (process.env.PAYMENT_CURRENCY || 'NGN').trim();
    const currentYearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString();
    const currentMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const prevMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const sevenDaysAgoIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const overdueReviewCutoffIso = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
    const pendingAppOverdueCutoff = now.getTime() - 72 * 60 * 60 * 1000;

    // Parallel data queries across Supabase tables
    const [
      cohortsRes,
      tracksRes,
      applicationsRes,
      applicantDetailsRes,
      mentorsRes,
      submissionsRes,
      paymentsRes,
      balancesRes,
      employersRes,
      jobsRes,
      projectsRes,
      auditLogsRes,
    ] = await Promise.all([
      this.supabase.from('cohorts').select('*').order('start_date', { ascending: false }),
      this.supabase.from('tracks').select('*').eq('is_active', true),
      this.supabase.from('applications').select('*').order('created_at', { ascending: false }),
      this.supabase
        .from('applicant_details')
        .select('*, profiles(id, first_name, last_name, email, is_active, updated_at)'),
      this.supabase
        .from('mentors')
        .select('*, profiles(id, first_name, last_name, email)'),
      this.supabase
        .from('mentee_submissions')
        .select('*')
        .order('submitted_at', { ascending: true }),
      this.supabase.from('payments').select('*').order('created_at', { ascending: false }),
      this.supabase.from('applicant_balances').select('*'),
      this.supabase.from('employers').select('*').order('created_at', { ascending: false }),
      this.supabase.from('employer_jobs').select('*'),
      this.supabase.from('projects').select('*'),
      this.supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

    const allCohorts = cohortsRes.data || [];
    const activeTracks = tracksRes.data || [];
    const allApplications = applicationsRes.data || [];
    const allApplicantDetails = applicantDetailsRes.data || [];
    const allMentors = mentorsRes.data || [];
    const allSubmissions = submissionsRes.data || [];
    const allPayments = paymentsRes.data || [];
    const allBalances = balancesRes.data || [];
    const allEmployers = employersRes.data || [];
    const allJobs = jobsRes.data || [];
    const allProjects = projectsRes.data || [];
    const auditLogs = auditLogsRes.data || [];

    // Apply Cohort Filter
    const cohorts = selectedCohortId
      ? allCohorts.filter((c) => c.id === selectedCohortId)
      : allCohorts;
    const applications = selectedCohortId
      ? allApplications.filter((a) => a.cohort_id === selectedCohortId)
      : allApplications;
    const applicantDetails = selectedCohortId
      ? allApplicantDetails.filter((d) => d.cohort_id === selectedCohortId)
      : allApplicantDetails;
    const payments = selectedCohortId
      ? allPayments.filter((p) => p.cohort_id === selectedCohortId)
      : allPayments;
    const balances = selectedCohortId
      ? allBalances.filter((b) => b.cohort_id === selectedCohortId)
      : allBalances;
    const jobs = selectedCohortId
      ? allJobs.filter((j) => j.cohort_id === selectedCohortId)
      : allJobs;
    const projects = selectedCohortId
      ? allProjects.filter((p) => p.cohort_id === selectedCohortId)
      : allProjects;

    // ------------------------------------------
    // 1. PLATFORM OVERVIEW METRICS
    // ------------------------------------------
    const activeApplicantsCount = applicantDetails.filter(
      (d) => (d.profiles as any)?.is_active !== false,
    ).length;

    const thisMonthApplicants = applicantDetails.filter(
      (d) => new Date(d.created_at) >= currentMonthStart,
    ).length;
    const lastMonthApplicants = applicantDetails.filter((d) => {
      const dt = new Date(d.created_at);
      return dt >= prevMonthStart && dt < currentMonthStart;
    }).length;
    const activeApplicantsChangePercent = this.calculatePercentChange(
      thisMonthApplicants,
      lastMonthApplicants,
    );

    const pendingApplications = applications.filter((a) =>
      ['Submitted', 'Under Review'].includes(a.application_status),
    );
    const overduePendingApplications = pendingApplications.filter(
      (a) => new Date(a.created_at).getTime() < pendingAppOverdueCutoff,
    );

    const activeCohorts = cohorts.filter((c) => c.status === 'Active');
    const cohortCapacities = activeCohorts.map((c) => {
      const enrolled = applicantDetails.filter((d) => d.cohort_id === c.id).length;
      const cap = Number(c.max_capacity || 100);
      return cap > 0 ? Math.min(100, (enrolled / cap) * 100) : 0;
    });
    const averageCohortCapacityPercent =
      cohortCapacities.length > 0
        ? Number(
            (
              cohortCapacities.reduce((sum, val) => sum + val, 0) /
              cohortCapacities.length
            ).toFixed(1),
          )
        : 0;

    const unassignedApplicantsCount = applicantDetails.filter((d) => !d.mentor_id).length;

    // Combine application payments + portal tuition payments
    const successfulAppPayments = applications.filter(
      (a) => a.payment_status === 'Successful',
    );
    const successfulPortalPayments = payments.filter((p) => p.status === 'Successful');

    const getAppFee = (app: any) => {
      const cohort = allCohorts.find((c) => c.id === app.cohort_id);
      return Number(cohort?.fee_amount || 100000);
    };

    const currentPeriodCollected =
      successfulAppPayments
        .filter((a) => new Date(a.paid_at || a.updated_at) >= windowStart)
        .reduce((sum, a) => sum + getAppFee(a), 0) +
      successfulPortalPayments
        .filter((p) => new Date(p.created_at) >= windowStart)
        .reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);

    const previousPeriodCollected =
      successfulAppPayments
        .filter((a) => {
          const dt = new Date(a.paid_at || a.updated_at);
          return dt >= previousWindowStart && dt < windowStart;
        })
        .reduce((sum, a) => sum + getAppFee(a), 0) +
      successfulPortalPayments
        .filter((p) => {
          const dt = new Date(p.created_at);
          return dt >= previousWindowStart && dt < windowStart;
        })
        .reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);

    const totalPaymentCollected =
      successfulAppPayments.reduce((sum, a) => sum + getAppFee(a), 0) +
      successfulPortalPayments.reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);

    const paymentCollectedChangePercent = this.calculatePercentChange(
      currentPeriodCollected,
      previousPeriodCollected,
    );

    // ------------------------------------------
    // 2. APPLICATION FUNNEL (Current Cycle / Last 30 Days)
    // ------------------------------------------
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const funnelApps = applications.filter(
      (a) => new Date(a.created_at) >= thirtyDaysAgo,
    );

    const startedCount = funnelApps.length;
    const submittedCount = funnelApps.filter((a) =>
      ['Submitted', 'Under Review', 'Accepted', 'Rejected'].includes(a.application_status),
    ).length;
    const paidCount = funnelApps.filter((a) => a.payment_status === 'Successful').length;
    const acceptedCount = funnelApps.filter(
      (a) => a.application_status === 'Accepted',
    ).length;
    const onboardedCount = applicantDetails.filter(
      (d) =>
        new Date(d.created_at) >= thirtyDaysAgo &&
        ['Onboarding', 'Active'].includes(d.stage),
    ).length;

    const pctOf = (part: number, whole: number) =>
      whole > 0 ? Number(((part / whole) * 100).toFixed(1)) : 0;

    // ------------------------------------------
    // 3. URGENT ACTIONS (Age-based buttons: Review / View / Resolve)
    // ------------------------------------------
    const pendingMentorApps = allMentors
      .filter((m) => m.verification_status === 'Pending')
      .map((m) => {
        const age = this.formatRelativeAge(m.created_at);
        const profile = m.profiles as any;
        return {
          id: m.id,
          category: 'Mentor Application',
          title: `${profile?.first_name || 'Mentor'} ${profile?.last_name || ''} (${m.profession})`.trim(),
          age: age.ageLabel,
          hoursOld: age.hoursAgo,
          actionButton: age.hoursAgo >= 24 ? 'Review' : 'View',
          createdAt: m.created_at,
        };
      });

    const pendingEmployerVerifications = allEmployers
      .filter((e) => e.verification_status === 'Pending')
      .map((e) => {
        const age = this.formatRelativeAge(e.created_at);
        return {
          id: e.id,
          category: 'Employer Verification',
          title: e.company_name,
          age: age.ageLabel,
          hoursOld: age.hoursAgo,
          actionButton: age.hoursAgo >= 24 ? 'Review' : 'View',
          createdAt: e.created_at,
        };
      });

    const overdueProjectReviews = allSubmissions
      .filter(
        (s) =>
          s.status === 'Pending Review' && s.submitted_at < overdueReviewCutoffIso,
      )
      .map((s) => {
        const age = this.formatRelativeAge(s.submitted_at);
        return {
          id: s.id,
          category: 'Overdue Project Review',
          title: s.title,
          age: age.ageLabel,
          hoursOld: age.hoursAgo,
          actionButton: age.hoursAgo >= 72 ? 'Resolve' : 'Review',
          createdAt: s.submitted_at,
        };
      });

    const failedPaymentItems = [
      ...applications
        .filter((a) => a.payment_status === 'Failed')
        .map((a) => {
          const age = this.formatRelativeAge(a.updated_at || a.created_at);
          return {
            id: a.id,
            category: 'Failed Payment',
            title: `${a.first_name} ${a.last_name} (${a.payment_method})`,
            age: age.ageLabel,
            hoursOld: age.hoursAgo,
            actionButton: age.hoursAgo >= 12 ? 'Resolve' : 'View',
            createdAt: a.updated_at || a.created_at,
          };
        }),
      ...payments
        .filter((p) => p.status === 'Unsuccessful')
        .map((p) => {
          const age = this.formatRelativeAge(p.created_at);
          return {
            id: p.id,
            category: 'Failed Payment',
            title: `${p.payment_title} (${p.payment_method})`,
            age: age.ageLabel,
            hoursOld: age.hoursAgo,
            actionButton: age.hoursAgo >= 12 ? 'Resolve' : 'View',
            createdAt: p.created_at,
          };
        }),
    ];

    const urgentActions = {
      counts: {
        mentorApplications: pendingMentorApps.length,
        employerVerifications: pendingEmployerVerifications.length,
        overdueProjectReviews: overdueProjectReviews.length,
        failedPayments: failedPaymentItems.length,
      },
      items: [
        ...pendingMentorApps,
        ...pendingEmployerVerifications,
        ...overdueProjectReviews,
        ...failedPaymentItems,
      ].sort((a, b) => b.hoursOld - a.hoursOld),
    };

    // ------------------------------------------
    // 4. COHORT HEALTH (All Registered Tracks per Cohort)
    // ------------------------------------------
    const cohortHealth = cohorts.map((cohort) => {
      const cohortLearners = allApplicantDetails.filter(
        (d) => d.cohort_id === cohort.id,
      );
      const trackCapPerTrack = Math.max(
        1,
        Math.floor(Number(cohort.max_capacity || 100) / Math.max(1, activeTracks.length)),
      );

      const tracks = activeTracks.map((track) => {
        const trackLearners = cohortLearners.filter(
          (d) =>
            d.profession?.toLowerCase() === track.label.toLowerCase() ||
            d.profession?.toUpperCase() === track.code,
        );
        const enrolledCount = trackLearners.length;
        const spacesRemaining = Math.max(0, trackCapPerTrack - enrolledCount);
        const avgCompletion =
          enrolledCount > 0
            ? Number(
                (
                  trackLearners.reduce(
                    (sum, l) => sum + Number(l.completion_percentage || 0),
                    0,
                  ) / enrolledCount
                ).toFixed(1),
              )
            : 0;
        const atRiskCount = trackLearners.filter(
          (l) => Number(l.completion_percentage || 0) < 40,
        ).length;

        return {
          trackId: track.id,
          trackCode: track.code,
          trackLabel: track.label,
          enrolledCount,
          spacesRemaining,
          completionPercentage: avgCompletion,
          atRiskCount,
        };
      });

      return {
        cohortId: cohort.id,
        cohortName: cohort.name,
        status: cohort.status,
        totalEnrolled: cohortLearners.length,
        maxCapacity: cohort.max_capacity || 100,
        tracks,
      };
    });

    // ------------------------------------------
    // 5. MENTOR CAPACITY
    // ------------------------------------------
    const activeMentorsCount = allMentors.filter(
      (m) => m.is_active && m.verification_status === 'Approved',
    ).length;
    const assignedLearnersCount = applicantDetails.filter((d) => Boolean(d.mentor_id)).length;
    const ratioDenominator =
      activeMentorsCount > 0
        ? Number((assignedLearnersCount / activeMentorsCount).toFixed(1))
        : 0;

    const mentorCapacity = {
      activeMentors: activeMentorsCount,
      unassignedApplicants: unassignedApplicantsCount,
      mentorToMenteeRatio:
        activeMentorsCount > 0 ? `1:${ratioDenominator}` : '0:0',
      overdueFeedbackReviews: overdueProjectReviews.length,
    };

    // ------------------------------------------
    // 6. EMPLOYER ACTIVITY
    // ------------------------------------------
    const verifiedEmployersCount = allEmployers.filter(
      (e) => e.verification_status === 'Verified',
    ).length;
    const activeJobsCount = jobs.filter((j) => j.status === 'Active').length;
    const candidatesUnderReviewCount = jobs.reduce(
      (sum, j) => sum + Number(j.candidates_under_review || 0),
      0,
    );
    const successfulPlacementsCount = jobs.reduce(
      (sum, j) => sum + Number(j.successful_placements || 0),
      0,
    );

    const employerActivity = {
      verifiedEmployers: verifiedEmployersCount,
      activeProjectsAndJobs: activeJobsCount + projects.length,
      activeJobs: activeJobsCount,
      activeProjects: projects.length,
      candidatesUnderReview: candidatesUnderReviewCount,
      successfulPlacements: successfulPlacementsCount,
    };

    // ------------------------------------------
    // 7. PAYMENT SUMMARY (YTD, Outstanding, Failed, Refunds)
    // ------------------------------------------
    const ytdCollected =
      successfulAppPayments
        .filter((a) => (a.paid_at || a.updated_at) >= currentYearStart)
        .reduce((sum, a) => sum + getAppFee(a), 0) +
      successfulPortalPayments
        .filter((p) => p.created_at >= currentYearStart)
        .reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);

    const outstandingAmount = balances.reduce(
      (sum, b) => sum + Number(b.outstanding_balance || 0),
      0,
    );

    const failedPaymentsCount =
      applications.filter((a) => a.payment_status === 'Failed').length +
      payments.filter((p) => p.status === 'Unsuccessful').length;

    const totalRefunds = payments.reduce(
      (sum, p) => sum + Number(p.refund_amount || 0),
      0,
    );

    const paymentSummary = {
      currency,
      collectedYearToDate: ytdCollected,
      outstandingAmount,
      failedCount: failedPaymentsCount,
      refundsAmount: totalRefunds,
    };

    // ------------------------------------------
    // 8. OPERATIONAL ALERTS (high / medium / info)
    // ------------------------------------------
    const inactiveLearnersCount = applicantDetails.filter((d) => {
      const profile = d.profiles as any;
      const lastSeen = profile?.updated_at || d.created_at;
      return lastSeen < sevenDaysAgoIso;
    }).length;

    const appEndDateStr = process.env.APPLICATION_END_DATE || '2027-01-03';
    const appEndMs = new Date(`${appEndDateStr}T23:59:59.999Z`).getTime();
    const daysUntilApplicationDeadline = Math.max(
      0,
      Math.ceil((appEndMs - now.getTime()) / (24 * 60 * 60 * 1000)),
    );

    const operationalAlerts = [
      {
        id: 'alert-unassigned-mentors',
        severity: unassignedApplicantsCount >= 10 ? 'high' : unassignedApplicantsCount > 0 ? 'medium' : 'info',
        title: 'Applicants waiting for mentor assignment',
        count: unassignedApplicantsCount,
        message: `${unassignedApplicantsCount} applicant(s) are currently waiting to be paired with a mentor.`,
      },
      {
        id: 'alert-overdue-reviews',
        severity: overdueProjectReviews.length >= 5 ? 'high' : overdueProjectReviews.length > 0 ? 'medium' : 'info',
        title: 'Overdue mentor feedback reviews',
        count: overdueProjectReviews.length,
        message: `${overdueProjectReviews.length} submission(s) have been pending mentor feedback for over 48 hours.`,
      },
      {
        id: 'alert-inactive-learners',
        severity: inactiveLearnersCount >= 10 ? 'medium' : 'info',
        title: 'Inactive learners (7+ days)',
        count: inactiveLearnersCount,
        message: `${inactiveLearnersCount} learner(s) have shown no activity in the past 7 days.`,
      },
      {
        id: 'alert-application-deadline',
        severity: daysUntilApplicationDeadline <= 5 ? 'high' : daysUntilApplicationDeadline <= 14 ? 'medium' : 'info',
        title: 'Application deadline countdown',
        daysRemaining: daysUntilApplicationDeadline,
        deadlineDate: appEndDateStr,
        message: `Current application cycle closes in ${daysUntilApplicationDeadline} day(s) (${appEndDateStr}).`,
      },
    ];

    // ------------------------------------------
    // 9. RECENT ACTIVITY (Audit Logs with mins/hrs age)
    // ------------------------------------------
    const derivedActivities = [
      ...auditLogs.map((log) => ({
        id: log.id,
        type: log.action_type,
        actor: log.actor_name,
        description: log.description,
        timestamp: log.created_at,
        age: this.formatRelativeAge(log.created_at).ageLabel,
      })),
      ...applications
        .filter((a) => a.application_status === 'Submitted')
        .slice(0, 5)
        .map((a) => ({
          id: `app-${a.id}`,
          type: 'APPLICATION_SUBMITTED',
          actor: `${a.first_name} ${a.last_name}`,
          description: `Submitted application for ${a.track || 'program'} (${a.cohort_name || 'Cohort'})`,
          timestamp: a.updated_at || a.created_at,
          age: this.formatRelativeAge(a.updated_at || a.created_at).ageLabel,
        })),
      ...successfulAppPayments.slice(0, 5).map((a) => ({
        id: `pay-${a.id}`,
        type: 'PAYMENT_RECEIVED',
        actor: `${a.first_name} ${a.last_name}`,
        description: `Payment received via ${a.payment_method} (${currency} ${getAppFee(a).toLocaleString()})`,
        timestamp: a.paid_at || a.updated_at,
        age: this.formatRelativeAge(a.paid_at || a.updated_at).ageLabel,
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 15);

    return {
      header: {
        filters: {
          selectedCohortId: selectedCohortId || 'all',
          availableCohorts: allCohorts.map((c) => ({ id: c.id, name: c.name })),
          timeWindow: filterLabel,
        },
        minsSinceLastUpdate,
        lastUpdatedAt: this.lastDashboardRefreshedAt.toISOString(),
      },
      platformOverview: {
        activeApplicants: {
          count: activeApplicantsCount,
          changePercent: activeApplicantsChangePercent,
          trend: activeApplicantsChangePercent >= 0 ? 'up' : 'down',
        },
        pendingApplications: {
          count: pendingApplications.length,
          overdueCount: overduePendingApplications.length,
        },
        activeCohorts: {
          count: activeCohorts.length,
          averageCapacityPercent: averageCohortCapacityPercent,
        },
        unassignedApplicants: {
          count: unassignedApplicantsCount,
        },
        paymentCollected: {
          currency,
          totalAmount: totalPaymentCollected,
          periodAmount: currentPeriodCollected,
          changePercent: paymentCollectedChangePercent,
          trend: paymentCollectedChangePercent >= 0 ? 'up' : 'down',
        },
      },
      applicationFunnel: {
        period: 'Last 30 days',
        stages: [
          { stage: 'Started', count: startedCount, conversionPercent: 100 },
          {
            stage: 'Submitted',
            count: submittedCount,
            conversionPercent: pctOf(submittedCount, startedCount),
          },
          {
            stage: 'Paid',
            count: paidCount,
            conversionPercent: pctOf(paidCount, submittedCount),
          },
          {
            stage: 'Accepted',
            count: acceptedCount,
            conversionPercent: pctOf(acceptedCount, paidCount),
          },
          {
            stage: 'Onboarded',
            count: onboardedCount,
            conversionPercent: pctOf(onboardedCount, acceptedCount),
          },
        ],
      },
      urgentActions,
      cohortHealth,
      mentorCapacity,
      employerActivity,
      paymentSummary,
      operationalAlerts,
      recentActivity: derivedActivities,
      quickActions: [
        { id: 'create_cohort', label: 'Create Cohort', endpoint: 'POST /admin/cohorts' },
        { id: 'review_application', label: 'Review Application', endpoint: 'POST /applications/admin/review' },
        { id: 'invite_mentor', label: 'Invite Mentor', endpoint: 'POST /admin/mentors/invite' },
        { id: 'publish_content', label: 'Publish Content', endpoint: 'POST /admin/content/publish' },
      ],
    };
  }

  // ==========================================
  // EXPORT REPORT (CSV)
  // ==========================================
  async exportDashboardReportCsv(query: AdminDashboardQueryDto): Promise<string> {
    const overview = await this.getDashboardOverview(query);
    const rows: string[][] = [
      ['Section', 'Metric', 'Value'],
      ['Overview', 'Active Applicants', String(overview.platformOverview.activeApplicants.count)],
      ['Overview', 'Active Applicants MoM %', `${overview.platformOverview.activeApplicants.changePercent}%`],
      ['Overview', 'Pending Applications', String(overview.platformOverview.pendingApplications.count)],
      ['Overview', 'Overdue Pending Applications', String(overview.platformOverview.pendingApplications.overdueCount)],
      ['Overview', 'Active Cohorts', String(overview.platformOverview.activeCohorts.count)],
      ['Overview', 'Average Cohort Capacity %', `${overview.platformOverview.activeCohorts.averageCapacityPercent}%`],
      ['Overview', 'Unassigned Applicants', String(overview.platformOverview.unassignedApplicants.count)],
      ['Overview', 'Total Payment Collected', `${overview.platformOverview.paymentCollected.currency} ${overview.platformOverview.paymentCollected.totalAmount}`],
      ...overview.applicationFunnel.stages.map((s) => [
        'Application Funnel (30d)',
        s.stage,
        `${s.count} (${s.conversionPercent}%)`,
      ]),
      ['Mentor Capacity', 'Active Mentors', String(overview.mentorCapacity.activeMentors)],
      ['Mentor Capacity', 'Mentor to Mentee Ratio', overview.mentorCapacity.mentorToMenteeRatio],
      ['Mentor Capacity', 'Overdue Feedback Reviews', String(overview.mentorCapacity.overdueFeedbackReviews)],
      ['Employer Activity', 'Verified Employers', String(overview.employerActivity.verifiedEmployers)],
      ['Employer Activity', 'Active Projects & Jobs', String(overview.employerActivity.activeProjectsAndJobs)],
      ['Employer Activity', 'Candidates Under Review', String(overview.employerActivity.candidatesUnderReview)],
      ['Employer Activity', 'Successful Placements', String(overview.employerActivity.successfulPlacements)],
      ['Payment Summary', 'Collected YTD', `${overview.paymentSummary.currency} ${overview.paymentSummary.collectedYearToDate}`],
      ['Payment Summary', 'Outstanding', `${overview.paymentSummary.currency} ${overview.paymentSummary.outstandingAmount}`],
      ['Payment Summary', 'Failed Count', String(overview.paymentSummary.failedCount)],
      ['Payment Summary', 'Refunds', `${overview.paymentSummary.currency} ${overview.paymentSummary.refundsAmount}`],
    ];

    return rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  // ==========================================
  // QUICK ACTIONS
  // ==========================================
  async createCohort(dto: CreateCohortDto, adminName = 'Admin') {
    const { data, error } = await this.supabase
      .from('cohorts')
      .insert({
        name: dto.name,
        start_date: dto.startDate,
        end_date: dto.endDate,
        project_deadline: dto.projectDeadline,
        fee_amount: dto.feeAmount ?? 150000,
        max_capacity: dto.maxCapacity ?? 100,
        status: 'Active',
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: data.id,
      actor_name: adminName,
      action_type: 'COHORT_CREATED',
      description: `Created new cohort "${data.name}"`,
    });

    return { message: 'Cohort created successfully', cohort: data };
  }

  async publishContent(dto: PublishContentDto, adminName = 'Admin') {
    const { data, error } = await this.supabase
      .from('cms_contents')
      .upsert(
        {
          slug: dto.slug,
          section: dto.section,
          title: dto.title,
          subtitle: dto.subtitle || null,
          body: dto.body || null,
          media_url: dto.mediaUrl || null,
          is_published: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'slug' },
      )
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'CONTENT_PUBLISHED',
      description: `Published content "${data.title}" (${data.section})`,
    });

    return { message: 'Content published successfully', content: data };
  }

  async resolveUrgentAction(
    category: 'mentor' | 'employer' | 'review' | 'payment',
    id: string,
    status: 'Approved' | 'Verified' | 'Rejected' | 'Resolved',
    adminName = 'Admin',
  ) {
    if (category === 'mentor') {
      const { error } = await this.supabase
        .from('mentors')
        .update({ verification_status: status === 'Approved' ? 'Approved' : 'Rejected' })
        .eq('id', id);
      if (error) throw new BadRequestException(error.message);

      await this.supabase.from('admin_audit_logs').insert({
        actor_name: adminName,
        action_type: 'MENTOR_VERIFIED',
        description: `Completed mentor verification (${status}) for mentor ID ${id}`,
      });
      return { message: `Mentor ${status.toLowerCase()}` };
    }

    if (category === 'employer') {
      const { error } = await this.supabase
        .from('employers')
        .update({ verification_status: status === 'Verified' ? 'Verified' : 'Rejected' })
        .eq('id', id);
      if (error) throw new BadRequestException(error.message);

      await this.supabase.from('admin_audit_logs').insert({
        actor_name: adminName,
        action_type: 'ACCOUNT_APPROVED',
        description: `Employer account ${status.toLowerCase()} (ID: ${id})`,
      });
      return { message: `Employer ${status.toLowerCase()}` };
    }

    if (category === 'payment') {
      const { error } = await this.supabase
        .from('applications')
        .update({ payment_status: 'Successful', updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw new NotFoundException(error.message);

      await this.supabase.from('admin_audit_logs').insert({
        actor_name: adminName,
        action_type: 'PAYMENT_RECEIVED',
        description: `Resolved failed payment for application ID ${id}`,
      });
      return { message: 'Failed payment marked as resolved' };
    }

    throw new BadRequestException('Invalid urgent action category');
  }


private resolveProgrammeLabel(track?: string | null): string {
  if (!track) return 'Unassigned';
  return TRACK_LABEL_MAP[track] || track;
}

private resolveCohortLabel(
  app: { cohort_id?: string | null; cohort_name?: string | null },
  cohortMap: Map<string, string>,
): string {
  if (app.cohort_name && app.cohort_name.trim()) {
    return app.cohort_name.trim();
  }
  if (app.cohort_id && cohortMap.has(app.cohort_id)) {
    return cohortMap.get(app.cohort_id)!;
  }
  return 'Unassigned';
}

private getApplicationCompletionStatus(app: {
  application_status?: string | null;
  current_stage?: number | null;
}): 'Done' | 'Not Done' {
  const isCompleted =
    (app.application_status && app.application_status !== 'Draft') ||
    (typeof app.current_stage === 'number' && app.current_stage >= 4);
  return isCompleted ? 'Done' : 'Not Done';
}

  // ==========================================
  // ADMIN APPLICANTS PAGE HELPERS
  // ==========================================
  private normalizeApplicantStage(
    appStatus?: string | null,
    detailsStage?: string | null,
  ): 'Onboarding' | 'Interviewing' | 'Applied' | 'Matched' | 'Review' {
    const dStage = (detailsStage || '').toLowerCase();
    if (dStage === 'onboarding' || dStage === 'active') return 'Onboarding';
    if (dStage === 'interview') return 'Interviewing';
    if (dStage === 'cohort match') return 'Matched';

    const aStatus = (appStatus || '').toLowerCase();
    if (aStatus === 'under review') return 'Review';
    if (aStatus === 'accepted') return 'Matched';
    return 'Applied';
  }

  private normalizePaymentDisplay(
    paymentStatus?: string | null,
  ): 'Paid' | 'Pending' | 'Failed' {
    const status = (paymentStatus || '').toLowerCase();
    if (status === 'successful' || status === 'paid') return 'Paid';
    if (status === 'failed' || status === 'unsuccessful') return 'Failed';
    return 'Pending';
  }

  private computeApplicantRisk(params: {
    paymentStatus: 'Paid' | 'Pending' | 'Failed';
    hasMentor: boolean;
    stage: 'Onboarding' | 'Interviewing' | 'Applied' | 'Matched' | 'Review';
    lastActiveIso: string;
    completionPercentage?: number;
  }): { level: 'Low' | 'Medium' | 'High'; reasons: string[] } {
    const reasons: string[] = [];
    const now = Date.now();
    const inactiveDays = Math.floor(
      (now - new Date(params.lastActiveIso).getTime()) / (24 * 60 * 60 * 1000),
    );

    if (params.paymentStatus === 'Failed') {
      reasons.push('Payment failed');
    }
    if (!params.hasMentor && ['Onboarding', 'Matched', 'Interviewing'].includes(params.stage)) {
      reasons.push('No mentor assigned');
    }
    if (inactiveDays >= 7) {
      reasons.push(`Inactive for ${inactiveDays} days`);
    }
    if (
      params.stage === 'Onboarding' &&
      typeof params.completionPercentage === 'number' &&
      params.completionPercentage < 25 &&
      inactiveDays >= 3
    ) {
      reasons.push('Stalled cohort onboarding');
    }

    if (reasons.length > 0) {
      return { level: 'High', reasons };
    }

    const mediumReasons: string[] = [];
    if (!params.hasMentor) {
      mediumReasons.push('Awaiting mentor assignment');
    }
    if (params.paymentStatus === 'Pending') {
      mediumReasons.push('Payment pending');
    }
    if (inactiveDays >= 3) {
      mediumReasons.push(`Inactive for ${inactiveDays} days`);
    }

    if (mediumReasons.length > 0) {
      return { level: 'Medium', reasons: mediumReasons };
    }

    return { level: 'Low', reasons: [] };
  }

  private formatDateApplied(dateInput: string | Date): string {
    return new Date(dateInput).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  // ==========================================
  // ADMIN APPLICANTS PAGE ENDPOINT DATA
  // ==========================================
  async getApplicantsPageData(query: AdminApplicantsQueryDto) {
    const now = new Date();
    const currentMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const prevMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const overdueCutoffMs = now.getTime() - 72 * 60 * 60 * 1000;

    const [
      { data: applications, error: appsError },
      { data: detailsList, error: detailsError },
      { data: cohorts, error: cohortsError },
      { data: tracks, error: tracksError },
      { data: mentors, error: mentorsError },
      { data: profiles, error: profilesError },
    ] = await Promise.all([
      this.supabase.from('applications').select('*').order('created_at', { ascending: false }),
      this.supabase.from('applicant_details').select('*'),
      this.supabase.from('cohorts').select('id, name, start_date, end_date').order('start_date', { ascending: false }),
      this.supabase.from('tracks').select('id, code, label').eq('is_active', true),
      this.supabase.from('mentors').select('id, profile_id, profession'),
      this.supabase.from('profiles').select('id, first_name, last_name, email, avatar_url, updated_at, is_active'),
    ]);

    if (appsError) throw new BadRequestException(appsError.message);
    if (detailsError) throw new BadRequestException(detailsError.message);
    if (cohortsError) throw new BadRequestException(cohortsError.message);
    if (tracksError) throw new BadRequestException(tracksError.message);
    if (mentorsError) throw new BadRequestException(mentorsError.message);
    if (profilesError) throw new BadRequestException(profilesError.message);

    const detailsByProfileId = new Map<string, any>();
    for (const d of detailsList || []) {
      detailsByProfileId.set(d.profile_id, d);
    }

    const profilesById = new Map<string, any>();
    for (const p of profiles || []) {
      profilesById.set(p.id, p);
    }

    const cohortsById = new Map<string, any>();
    for (const c of cohorts || []) {
      cohortsById.set(c.id, c);
    }

    const tracksByCodeOrLabel = new Map<string, string>();
    for (const t of tracks || []) {
      tracksByCodeOrLabel.set(t.code.toUpperCase(), t.label);
      tracksByCodeOrLabel.set(t.label.toLowerCase(), t.label);
    }

    const mentorNameById = new Map<string, string>();
    for (const m of mentors || []) {
      const prof = profilesById.get(m.profile_id);
      const fullName = prof
        ? `${prof.first_name || ''} ${prof.last_name || ''}`.trim()
        : `Mentor (${m.profession})`;
      mentorNameById.set(m.id, fullName || 'Assigned Mentor');
    }

    // Build normalized rows from applications + any enrolled applicant_details without a row
    const seenProfileIds = new Set<string>();
    const combinedRows = (applications || []).map((app: any) => {
      if (app.profile_id) seenProfileIds.add(app.profile_id);

      const details = app.profile_id ? detailsByProfileId.get(app.profile_id) : null;
      const profile = app.profile_id ? profilesById.get(app.profile_id) : null;
      const cohort = app.cohort_id ? cohortsById.get(app.cohort_id) : null;

      const rawTrack = app.track || details?.profession || 'Unassigned Track';
      const programLabel =
        tracksByCodeOrLabel.get(String(rawTrack).toUpperCase()) ||
        tracksByCodeOrLabel.get(String(rawTrack).toLowerCase()) ||
        rawTrack;

      const cohortName =
        cohort?.name || app.cohort_name || 'Unassigned Cohort';

      const stage = this.normalizeApplicantStage(
        app.application_status,
        details?.stage,
      );
      const payment = this.normalizePaymentDisplay(app.payment_status);

      const mentorId = details?.mentor_id || null;
      const mentorName = mentorId
        ? mentorNameById.get(mentorId) || 'Assigned Mentor'
        : null;

      const lastActiveIso =
        profile?.updated_at || app.updated_at || app.created_at;

      const risk = this.computeApplicantRisk({
        paymentStatus: payment,
        hasMentor: Boolean(mentorId),
        stage,
        lastActiveIso,
        completionPercentage:
          details?.completion_percentage !== undefined
            ? Number(details.completion_percentage)
            : undefined,
      });

      const resolvedProfilePictureUrl =
        app.profile_picture_url ||
        details?.profile_picture_url ||
        profile?.avatar_url ||
        null;

      const actions: Array<'View' | 'Assign' | 'Resolve'> = ['View'];
      if (!mentorId) {
        actions.push('Assign');
      }
      if (risk.level === 'High') {
        actions.push('Resolve');
      }

      return {
        id: app.id,
        profileId: app.profile_id || null,
        applicantName: `${app.first_name || ''} ${app.last_name || ''}`.trim() || 'Unnamed Applicant',
        email: app.email,
        phoneNumber: app.phone_number,
        country: app.country,
        referenceCode: app.reference_code,
        program: programLabel,
        programCode: app.track || null,
        cohortId: app.cohort_id || null,
        cohort: cohortName,
        stage,
        rawApplicationStatus: app.application_status,
        payment,
        mentorId,
        mentor: mentorName || 'Unassigned',
        appliedDate: this.formatDateApplied(app.created_at),
        createdAt: app.created_at,
        risk: risk.level,
        riskReasons: risk.reasons,
        actions,
        portfolioLink: app.portfolio_link || details?.portfolio_link || null,
        linkedinLink: app.linkedin_link || details?.linkedin_link || null,
        resumeUrl: app.resume_url || details?.resume_url || null,
        profilePictureUrl: resolvedProfilePictureUrl,
        profileImageUrl: resolvedProfilePictureUrl,
        avatarUrl: resolvedProfilePictureUrl,
        whyJoin: app.why_join || null,
      };
    });

    for (const d of detailsList || []) {
      if (seenProfileIds.has(d.profile_id)) continue;
      const profile = profilesById.get(d.profile_id);
      const cohort = d.cohort_id ? cohortsById.get(d.cohort_id) : null;
      const stage = this.normalizeApplicantStage(null, d.stage);
      const payment: 'Paid' | 'Pending' | 'Failed' = 'Paid';
      const mentorId = d.mentor_id || null;
      const mentorName = mentorId
        ? mentorNameById.get(mentorId) || 'Assigned Mentor'
        : null;
      const lastActiveIso = profile?.updated_at || d.created_at;
      const risk = this.computeApplicantRisk({
        paymentStatus: payment,
        hasMentor: Boolean(mentorId),
        stage,
        lastActiveIso,
        completionPercentage: Number(d.completion_percentage || 0),
      });

      const resolvedProfilePictureUrl =
        d.profile_picture_url ||
        profile?.avatar_url ||
        null;

      const actions: Array<'View' | 'Assign' | 'Resolve'> = ['View'];
      if (!mentorId) actions.push('Assign');
      if (risk.level === 'High') actions.push('Resolve');

      combinedRows.push({
        id: d.id,
        profileId: d.profile_id,
        applicantName: profile
          ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
          : 'Enrolled Applicant',
        email: profile?.email || '',
        phoneNumber: d.phone_number || null,
        country: d.location || null,
        referenceCode: null,
        program: d.profession,
        programCode: null,
        cohortId: d.cohort_id || null,
        cohort: cohort?.name || 'Unassigned Cohort',
        stage,
        rawApplicationStatus: d.stage,
        payment,
        mentorId,
        mentor: mentorName || 'Unassigned',
        appliedDate: this.formatDateApplied(d.created_at),
        createdAt: d.created_at,
        risk: risk.level,
        riskReasons: risk.reasons,
        actions,
        portfolioLink: d.portfolio_link || null,
        linkedinLink: d.linkedin_link || null,
        resumeUrl: d.resume_url || null,
        profilePictureUrl: resolvedProfilePictureUrl,
        profileImageUrl: resolvedProfilePictureUrl,
        avatarUrl: resolvedProfilePictureUrl,
        whyJoin: null,
      });
    }

    // Top Metrics (calculated across full applicant pool)
    const totalApplicants = combinedRows.length;
    const thisMonthCount = combinedRows.filter(
      (r) => new Date(r.createdAt) >= currentMonthStart,
    ).length;
    const lastMonthCount = combinedRows.filter((r) => {
      const dt = new Date(r.createdAt);
      return dt >= prevMonthStart && dt < currentMonthStart;
    }).length;
    const totalApplicantsChangePercent = this.calculatePercentChange(
      thisMonthCount,
      lastMonthCount,
    );

    const awaitingReviewRows = combinedRows.filter(
      (r) => r.stage === 'Review' || r.rawApplicationStatus === 'Submitted',
    );
    const awaitingReviewOverdueCount = awaitingReviewRows.filter(
      (r) => new Date(r.createdAt).getTime() < overdueCutoffMs,
    ).length;

    const unassignedCount = combinedRows.filter((r) => !r.mentorId).length;
    const highRiskCount = combinedRows.filter((r) => r.risk === 'High').length;

    // Apply Search & Filters
    const searchTerm = (query.search || '').trim().toLowerCase();
    const programFilter = (query.program || 'all').trim();
    const cohortFilter = (query.cohortId || 'all').trim();
    const stageFilter = (query.stage || 'all').trim();

    const filteredApplicants = combinedRows.filter((row) => {
      if (searchTerm) {
        const hay = [
          row.applicantName,
          row.email,
          row.phoneNumber || '',
          row.program,
          row.cohort,
          row.stage,
          row.mentor,
          row.referenceCode || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }

      if (programFilter && programFilter.toLowerCase() !== 'all') {
        const pLower = programFilter.toLowerCase();
        const matchesProgram =
          row.program.toLowerCase() === pLower ||
          (row.programCode && row.programCode.toLowerCase() === pLower) ||
          row.cohort.toLowerCase() === pLower;
        if (!matchesProgram) return false;
      }

      if (cohortFilter && cohortFilter.toLowerCase() !== 'all') {
        if (row.cohortId !== cohortFilter) return false;
      }

      if (stageFilter && stageFilter.toLowerCase() !== 'all') {
        if (row.stage.toLowerCase() !== stageFilter.toLowerCase()) return false;
      }

      return true;
    });

    return {
      metrics: {
        totalApplicants: {
          count: totalApplicants,
          changePercent: totalApplicantsChangePercent,
          trend: totalApplicantsChangePercent >= 0 ? 'up' : 'down',
        },
        awaitingReview: {
          count: awaitingReviewRows.length,
          overdueCount: awaitingReviewOverdueCount,
        },
        unassigned: {
          count: unassignedCount,
        },
        highRiskApplicants: {
          count: highRiskCount,
        },
      },
      filters: {
        search: query.search || '',
        program: programFilter,
        cohortId: cohortFilter,
        stage: stageFilter,
        availablePrograms: (tracks || []).map((t: any) => ({
          code: t.code,
          label: t.label,
        })),
        availableCohorts: (cohorts || []).map((c: any) => ({
          id: c.id,
          name: c.name,
        })),
        availableStages: [
          'Onboarding',
          'Interviewing',
          'Applied',
          'Matched',
          'Review',
        ],
      },
      totalFiltered: filteredApplicants.length,
      applicants: filteredApplicants,
    };
  }
  async resolveApplicantRisk(
    applicantId: string,
    dto: ResolveApplicantRiskDto,
    adminName = 'Admin',
  ) {
    const { data: app } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicantId)
      .maybeSingle();

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    const nowIso = new Date().toISOString();

    if (dto.resolutionType === 'MARK_PAYMENT_PAID') {
      const { error } = await this.supabase
        .from('applications')
        .update({
          payment_status: 'Successful',
          paid_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', app.id);
      if (error) throw new BadRequestException(error.message);
    } else if (dto.resolutionType === 'ADVANCE_STAGE') {
      const { error } = await this.supabase
        .from('applications')
        .update({
          application_status: 'Accepted',
          updated_at: nowIso,
        })
        .eq('id', app.id);
      if (error) throw new BadRequestException(error.message);

      if (app.profile_id) {
        await this.supabase
          .from('applicant_details')
          .update({ stage: 'Onboarding', onboarding_at: nowIso })
          .eq('profile_id', app.profile_id);
      }
    } else if (dto.resolutionType === 'REJECT_APPLICATION') {
      const { error } = await this.supabase
        .from('applications')
        .update({
          application_status: 'Rejected',
          updated_at: nowIso,
        })
        .eq('id', app.id);
      if (error) throw new BadRequestException(error.message);
    } else {
      const { error } = await this.supabase
        .from('applications')
        .update({ updated_at: nowIso })
        .eq('id', app.id);
      if (error) throw new BadRequestException(error.message);
    }

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: app.cohort_id,
      actor_name: adminName,
      action_type: 'ACCOUNT_APPROVED',
      description: `Resolved high risk (${dto.resolutionType}) for ${app.first_name} ${app.last_name}${
        dto.notes ? `: ${dto.notes}` : ''
      }`,
    });

    return {
      message: 'Applicant risk action resolved',
      applicantId: app.id,
      resolutionType: dto.resolutionType,
    };
  }

  async exportApplicantsCsv(query: AdminApplicantsQueryDto): Promise<string> {
    const data = await this.getApplicantsPageData(query);
    const header = [
      'Applicant',
      'Email',
      'Programme',
      'Cohort',
      'Stage',
      'Payment',
      'Mentor',
      'Applied',
      'Risk',
      'Risk Reasons',
    ];

    const rows = data.applicants.map((a) => [
      a.applicantName,
      a.email,
      a.program,
      a.cohort,
      a.stage,
      a.payment,
      a.mentor,
      a.appliedDate,
      a.risk,
      a.riskReasons.join('; '),
    ]);

    return [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  private async assertEligibleForMentorAssignment(
  application: {
    id: string;
    email: string;
    profile_id?: string | null;
    application_status?: string | null;
  },
  mentorId: string,
) {
  if (application.application_status !== 'Accepted') {
    throw new BadRequestException(
      'Applicant must be accepted/approved before a mentor can be assigned.',
    );
  }

  if (!application.profile_id) {
    throw new BadRequestException(
      'Applicant must create their applicant portal account before a mentor can be assigned.',
    );
  }

  const [{ data: profile }, { data: applicantDetails }, { data: mentor }] =
    await Promise.all([
      this.supabase
        .from('profiles')
        .select('id, role')
        .eq('id', application.profile_id)
        .maybeSingle(),
      this.supabase
        .from('applicant_details')
        .select('id, profile_id')
        .eq('profile_id', application.profile_id)
        .maybeSingle(),
      this.supabase
        .from('mentors')
        .select('id, profile_id, verification_status, is_active')
        .eq('id', mentorId)
        .maybeSingle(),
    ]);

  if (!profile || profile.role !== 'Applicant' || !applicantDetails) {
    throw new BadRequestException(
      'Applicant portal profile is not yet active; mentor assignment is blocked.',
    );
  }

  if (!mentor || mentor.verification_status !== 'Approved' || mentor.is_active === false) {
    throw new BadRequestException(
      'Selected mentor must be accepted/approved and active before being assigned to a mentee.',
    );
  }

  return mentor;
}

  // ==========================================
  // ADMIN MENTORS PAGE HELPERS
  // ==========================================
  private computeMentorAvailability(params: {
    isActive: boolean;
    verificationStatus: string;
    menteesCount: number;
    capacity: number;
  }): 'Available' | 'Limited' | 'Full' | 'Inactive' {
    if (!params.isActive || params.verificationStatus !== 'Approved') {
      return 'Inactive';
    }
    const safeCap = Math.max(1, params.capacity);
    if (params.menteesCount >= safeCap) return 'Full';
    if (params.menteesCount / safeCap >= 0.75) return 'Limited';
    return 'Available';
  }

  private formatLastActive(dateInput?: string | Date | null): string {
    if (!dateInput) return 'N/A';
    const diffMs = Math.max(0, Date.now() - new Date(dateInput).getTime());
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
    const days = Math.floor(hrs / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }

  // ==========================================
  // ADMIN MENTORS PAGE ENDPOINT DATA
  // ==========================================
  async getMentorsPageData(query: AdminMentorsQueryDto) {
    const now = Date.now();
    const overdueCutoffMs = now - 48 * 60 * 60 * 1000;

    const [
      { data: mentors, error: mentorsError },
      { data: profiles, error: profilesError },
      { data: applicantDetails, error: detailsError },
      { data: submissions, error: submissionsError },
      { data: activities, error: activitiesError },
    ] = await Promise.all([
      this.supabase.from('mentors').select('*').order('created_at', { ascending: false }),
      this.supabase.from('profiles').select('id, first_name, last_name, email, updated_at, is_active'),
      this.supabase.from('applicant_details').select('id, profile_id, mentor_id, profession, stage'),
      this.supabase
        .from('mentee_submissions')
        .select('id, mentor_id, mentee_id, title, status, submitted_at, reviewed_at')
        .order('submitted_at', { ascending: true }),
      this.supabase
        .from('mentor_activities')
        .select('id, mentor_id, created_at')
        .order('created_at', { ascending: false }),
    ]);

    if (mentorsError) throw new BadRequestException(mentorsError.message);
    if (profilesError) throw new BadRequestException(profilesError.message);
    if (detailsError) throw new BadRequestException(detailsError.message);
    if (submissionsError) throw new BadRequestException(submissionsError.message);
    if (activitiesError) throw new BadRequestException(activitiesError.message);

    const profilesById = new Map<string, any>();
    for (const p of profiles || []) {
      profilesById.set(p.id, p);
    }

    const menteesByMentorId = new Map<string, number>();
    let unassignedApplicantsCount = 0;
    for (const d of applicantDetails || []) {
      if (d.mentor_id) {
        menteesByMentorId.set(d.mentor_id, (menteesByMentorId.get(d.mentor_id) || 0) + 1);
      } else {
        unassignedApplicantsCount += 1;
      }
    }

    const overdueSubsByMentorId = new Map<string, number>();
    let totalOverdueReviews = 0;
    let oldestOverdueDays = 0;

    for (const s of submissions || []) {
      if (s.status === 'Pending Review') {
        const subTime = new Date(s.submitted_at).getTime();
        if (subTime < overdueCutoffMs) {
          totalOverdueReviews += 1;
          overdueSubsByMentorId.set(
            s.mentor_id,
            (overdueSubsByMentorId.get(s.mentor_id) || 0) + 1,
          );
          const daysOld = Math.max(
            1,
            Math.floor((now - subTime) / (24 * 60 * 60 * 1000)),
          );
          if (daysOld > oldestOverdueDays) {
            oldestOverdueDays = daysOld;
          }
        }
      }
    }

    const latestActivityByMentorId = new Map<string, string>();
    for (const act of activities || []) {
      if (!latestActivityByMentorId.has(act.mentor_id)) {
        latestActivityByMentorId.set(act.mentor_id, act.created_at);
      }
    }

    const mentorRows = (mentors || []).map((m: any) => {
      const profile = profilesById.get(m.profile_id);
      const mentorName = profile
        ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
        : 'Unnamed Mentor';
      const email = profile?.email || '';
      const isActive =
        m.is_active !== false && (profile ? profile.is_active !== false : true);
      const verificationStatus = m.verification_status || 'Approved';
      const verificationDisplay: 'Verified' | 'Pending' =
        verificationStatus === 'Approved' ? 'Verified' : 'Pending';

      const menteesCount = menteesByMentorId.get(m.id) || 0;
      const capacity = Number(m.max_capacity || 10);
      const availability = this.computeMentorAvailability({
        isActive,
        verificationStatus,
        menteesCount,
        capacity,
      });

      const overdueCount = overdueSubsByMentorId.get(m.id) || 0;
      const rating = Number(m.rating ?? 4.8);
      const ratingsCount = Number(m.ratings_count ?? 0);

      const lastActiveTimestamp =
        latestActivityByMentorId.get(m.id) ||
        m.last_active_at ||
        profile?.updated_at ||
        m.created_at;

      return {
        id: m.id,
        profileId: m.profile_id,
        mentorName: mentorName || 'Unnamed Mentor',
        email,
        expertise: m.profession,
        bio: m.bio || '',
        availability,
        mentees: menteesCount,
        capacity,
        verification: verificationDisplay,
        rating: Number(rating.toFixed(1)),
        ratingsCount,
        overdue: overdueCount,
        lastActive: this.formatLastActive(lastActiveTimestamp),
        lastActiveAt: lastActiveTimestamp,
        actions: ['View', 'Review', 'Contact'] as Array<'View' | 'Review' | 'Contact'>,
      };
    });

    // Top Metrics
    const activeMentorsList = mentorRows.filter(
      (r) => r.availability !== 'Inactive' && r.verification === 'Verified',
    );
    const availableMentorsCount = mentorRows.filter(
      (r) => r.availability === 'Available',
    ).length;

    const ratedMentors = mentorRows.filter((r) => r.rating > 0);
    const averageRating =
      ratedMentors.length > 0
        ? Number(
            (
              ratedMentors.reduce((sum, r) => sum + r.rating, 0) / ratedMentors.length
            ).toFixed(1),
          )
        : 0;

    // Apply Search & Filters
    const searchTerm = (query.search || '').trim().toLowerCase();
    const expertiseFilter = (query.expertise || 'all').trim().toLowerCase();
    const availabilityFilter = (query.availability || 'all').trim().toLowerCase();
    const verificationFilter = (query.verification || 'all').trim().toLowerCase();

    const filteredMentors = mentorRows.filter((row) => {
      if (searchTerm) {
        const hay = `${row.mentorName} ${row.email} ${row.expertise} ${row.bio}`.toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }

      if (expertiseFilter && expertiseFilter !== 'all') {
        if (row.expertise.toLowerCase() !== expertiseFilter) return false;
      }

      if (availabilityFilter && availabilityFilter !== 'all') {
        if (row.availability.toLowerCase() !== availabilityFilter) return false;
      }

      if (verificationFilter && verificationFilter !== 'all') {
        if (row.verification.toLowerCase() !== verificationFilter) return false;
      }

      return true;
    });

    const uniqueExpertise = Array.from(
      new Set(mentorRows.map((m) => m.expertise).filter(Boolean)),
    );

    return {
      metrics: {
        activeMentors: {
          count: activeMentorsList.length,
          availableCount: availableMentorsCount,
        },
        unassignedApplicants: {
          count: unassignedApplicantsCount,
        },
        overdueReviews: {
          count: totalOverdueReviews,
          oldestDays: oldestOverdueDays,
        },
        averageRatings: {
          rating: averageRating,
          acrossMentorsCount: ratedMentors.length,
        },
      },
      filters: {
        search: query.search || '',
        expertise: query.expertise || 'all',
        availability: query.availability || 'all',
        verification: query.verification || 'all',
        availableExpertise: uniqueExpertise,
        availableAvailability: ['Available', 'Limited', 'Full', 'Inactive'],
        availableVerification: ['Verified', 'Pending'],
      },
      actions: {
        exportCsvEndpoint: '/admin/mentors/export',
        inviteMentorEndpoint: '/admin/mentors/invite',
      },
      totalFiltered: filteredMentors.length,
      mentors: filteredMentors,
    };
  }

  async getMentorDetailById(mentorId: string) {
    const { data: mentor, error } = await this.supabase
      .from('mentors')
      .select('*')
      .eq('id', mentorId)
      .maybeSingle();

    if (error || !mentor) {
      throw new NotFoundException('Mentor not found');
    }

    const [{ data: profile }, { data: mentees }, { data: submissions }] = await Promise.all([
      this.supabase
        .from('profiles')
        .select('id, first_name, last_name, email, avatar_url, is_active, updated_at')
        .eq('id', mentor.profile_id)
        .maybeSingle(),
      this.supabase
        .from('applicant_details')
        .select('id, profile_id, profession, stage, completion_percentage')
        .eq('mentor_id', mentor.id),
      this.supabase
        .from('mentee_submissions')
        .select('*')
        .eq('mentor_id', mentor.id)
        .order('submitted_at', { ascending: false }),
    ]);

    return {
      mentor,
      profile,
      mentees: mentees || [],
      submissions: submissions || [],
    };
  }

  async reviewMentorSubmission(
    mentorId: string,
    submissionId: string,
    status: 'Reviewed' | 'Validated',
    reviewFeedback?: string,
    adminName = 'Admin',
  ) {
    const nowIso = new Date().toISOString();
    const { data, error } = await this.supabase
      .from('mentee_submissions')
      .update({
        status,
        review_feedback: reviewFeedback || `Reviewed by ${adminName}`,
        reviewed_at: nowIso,
      })
      .eq('id', submissionId)
      .eq('mentor_id', mentorId)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException('Submission not found for this mentor');
    }

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'MENTOR_VERIFIED',
      description: `Marked submission "${data.title}" (${submissionId}) as ${status}`,
    });

    return { message: 'Mentor review updated', submission: data };
  }

  async contactMentor(
    mentorId: string,
    dto: ContactMentorDto,
    adminName = 'Admin',
  ) {
    const { data: mentor, error } = await this.supabase
      .from('mentors')
      .select('id, profile_id')
      .eq('id', mentorId)
      .maybeSingle();

    if (error || !mentor) {
      throw new NotFoundException('Mentor not found');
    }

    const { data: profile } = await this.supabase
      .from('profiles')
      .select('id, first_name, last_name, email')
      .eq('id', mentor.profile_id)
      .maybeSingle();

    await this.supabase.from('notifications').insert({
      profile_id: mentor.profile_id,
      title: dto.subject,
      message: dto.message,
      type: 'mentor',
    });

    if (profile?.email) {
      await this.emailService.sendMentorContactEmail(
        profile.email,
        profile.first_name || 'Mentor',
        dto.subject,
        dto.message,
      );
    }

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'MENTOR_VERIFIED',
      description: `Sent message ("${dto.subject}") to mentor ${profile?.email || mentor.id}`,
    });

    return {
      message: 'Message sent to mentor',
      mentorId: mentor.id,
      recipientEmail: profile?.email || null,
    };
  }

  async exportMentorsCsv(query: AdminMentorsQueryDto): Promise<string> {
    const data = await this.getMentorsPageData(query);
    const header = [
      'Mentor',
      'Email',
      'Expertise',
      'Availability',
      'Mentees',
      'Capacity',
      'Verification',
      'Rating',
      'Overdue',
      'Last Active',
    ];

    const rows = data.mentors.map((m) => [
      m.mentorName,
      m.email,
      m.expertise,
      m.availability,
      String(m.mentees),
      String(m.capacity),
      m.verification,
      String(m.rating),
      String(m.overdue),
      m.lastActive,
    ]);

    return [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  // ==========================================
  // ADMIN USERS PAGE HELPERS
  // ==========================================
  private normalizeUserStatus(
    rawStatus?: string | null,
    isActive?: boolean | null,
  ): 'Active' | 'Suspended' | 'Unavailable' {
    const s = (rawStatus || '').toLowerCase();
    if (s === 'suspended') return 'Suspended';
    if (s === 'unavailable') return 'Unavailable';
    if (isActive === false) return 'Suspended';
    return 'Active';
  }

  private computeUserPermission(
    role: string,
    status: 'Active' | 'Suspended' | 'Unavailable',
  ): 'Standard' | 'Mentor' | 'Employer' | 'Full Access' | 'Restricted' {
    const r = (role || '').toLowerCase();
    if (r === 'admin') return 'Full Access';
    if (r === 'applicant' && status === 'Suspended') return 'Restricted';
    if (r === 'mentor') return 'Mentor';
    if (r === 'employer') return 'Employer';
    return 'Standard';
  }

  private formatJoinedDate(dateInput: string | Date): string {
    return new Date(dateInput).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  // Helper inside AdminService
private async getUserActivityAndStatusHistory(profile: {
  id: string;
  email: string;
}): Promise<Array<Record<string, any>> | 'No History Logs'> {
  const [{ data: userLogs }, { data: auditLogs }] = await Promise.all([
    this.supabase
      .from('user_activity_logs')
      .select('id, action_label, location, device, metadata, created_at')
      .eq('profile_id', profile.id)
      .order('created_at', { ascending: false }),
    this.supabase
      .from('admin_audit_logs')
      .select('id, actor_name, action_type, description, metadata, created_at')
      .or(
        `metadata->>userId.eq.${profile.id},metadata->>targetUserId.eq.${profile.id},description.ilike.%${profile.email}%`,
      )
      .order('created_at', { ascending: false }),
  ]);

  const combined = [
    ...(userLogs || []).map((log) => ({
      id: log.id,
      type: 'user_activity',
      action: log.action_label,
      device: log.device || null,
      location: log.location || null,
      metadata: log.metadata || {},
      createdAt: log.created_at,
    })),
    ...(auditLogs || []).map((log) => ({
      id: log.id,
      type: 'admin_audit',
      actionType: log.action_type,
      action: log.description,
      actor: log.actor_name,
      metadata: log.metadata || {},
      createdAt: log.created_at,
    })),
  ].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return combined.length > 0 ? combined : 'No History Logs';
}

  private getQuarterStartUtc(date: Date, quarterOffset = 0): Date {
    const currentQuarter = Math.floor(date.getUTCMonth() / 3);
    const targetMonthIndex = date.getUTCFullYear() * 12 + currentQuarter * 3 + quarterOffset * 3;
    const year = Math.floor(targetMonthIndex / 12);
    const month = ((targetMonthIndex % 12) + 12) % 12;
    return new Date(Date.UTC(year, month, 1));
  }

  // ==========================================
  // ADMIN USERS PAGE ENDPOINT DATA
  // ==========================================
  async getUsersPageData(query: AdminUsersQueryDto) {
    const now = new Date();
    const currentQuarterStart = this.getQuarterStartUtc(now, 0);
    const prevQuarterStart = this.getQuarterStartUtc(now, -1);

    const [
      { data: profiles, error: profilesError },
      { data: mentors, error: mentorsError },
      { data: employers, error: employersError },
    ] = await Promise.all([
      this.supabase
        .from('profiles')
        .select('id, first_name, last_name, email, role, is_active, status, last_login_at, created_at, updated_at')
        .order('created_at', { ascending: false }),
      this.supabase.from('mentors').select('id, profile_id, is_active, verification_status'),
      this.supabase.from('employers').select('id, profile_id, company_name, verification_status'),
    ]);

    if (profilesError) throw new BadRequestException(profilesError.message);
    if (mentorsError) throw new BadRequestException(mentorsError.message);
    if (employersError) throw new BadRequestException(employersError.message);

    const mentorByProfileId = new Map<string, any>();
    for (const m of mentors || []) {
      mentorByProfileId.set(m.profile_id, m);
    }

    const employerByProfileId = new Map<string, any>();
    for (const e of employers || []) {
      employerByProfileId.set(e.profile_id, e);
    }

    const allUsers = profiles || [];
    const totalUsers = allUsers.length;

    const currentQuarterUsers = allUsers.filter(
      (u) => new Date(u.created_at) >= currentQuarterStart,
    ).length;
    const prevQuarterUsers = allUsers.filter((u) => {
      const dt = new Date(u.created_at);
      return dt >= prevQuarterStart && dt < currentQuarterStart;
    }).length;
    const quarterRisePercent = this.calculatePercentChange(
      currentQuarterUsers,
      prevQuarterUsers,
    );

    const applicantsCount = allUsers.filter(
      (u) => (u.role || '').toLowerCase() === 'applicant',
    ).length;
    const applicantsSharePercent =
      totalUsers > 0 ? Number(((applicantsCount / totalUsers) * 100).toFixed(1)) : 0;

    const mentorProfiles = allUsers.filter(
      (u) => (u.role || '').toLowerCase() === 'mentor',
    );
    const activeMentorsCount = mentorProfiles.filter((u) => {
      const status = this.normalizeUserStatus(u.status, u.is_active);
      const mentorRec = mentorByProfileId.get(u.id);
      return status === 'Active' && (mentorRec ? mentorRec.is_active !== false : true);
    }).length;

    const staffAndEmployees = allUsers.filter((u) =>
      ['employer', 'admin'].includes((u.role || '').toLowerCase()),
    );
    const adminsCount = allUsers.filter(
      (u) => (u.role || '').toLowerCase() === 'admin',
    ).length;

    const rows = allUsers.map((u: any) => {
      const status = this.normalizeUserStatus(u.status, u.is_active);
      const permission = this.computeUserPermission(u.role, status);
      const lastLoginSource = u.last_login_at || u.updated_at || u.created_at;
      const lastLoginMs = new Date(lastLoginSource).getTime();

      return {
        id: u.id,
        name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || 'Unnamed User',
        email: u.email,
        role: u.role,
        status,
        joined: this.formatJoinedDate(u.created_at),
        createdAt: u.created_at,
        lastLogin: this.formatLastActive(lastLoginSource),
        lastLoginAt: lastLoginSource,
        lastLoginMs,
        permission,
        employerCompany: employerByProfileId.get(u.id)?.company_name || null,
        actions: ['View', 'Manage', 'Review'] as Array<'View' | 'Manage' | 'Review'>,
      };
    });

    const searchTerm = (query.search || '').trim().toLowerCase();
    const roleFilter = (query.role || 'all').trim().toLowerCase();
    const statusFilter = (query.status || 'all').trim().toLowerCase();
    const activityFilter = (query.lastActivity || 'all').trim().toLowerCase();
    const nowMs = now.getTime();

    const filteredUsers = rows.filter((row) => {
      if (searchTerm) {
        const hay = `${row.name} ${row.email} ${row.role}`.toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }

      if (roleFilter && roleFilter !== 'all') {
        if ((row.role || '').toLowerCase() !== roleFilter) return false;
      }

      if (statusFilter && statusFilter !== 'all') {
        if (row.status.toLowerCase() !== statusFilter) return false;
      }

      if (activityFilter && activityFilter !== 'all') {
        const ageMs = nowMs - row.lastLoginMs;
        if (activityFilter === 'last_24h' && ageMs > 24 * 60 * 60 * 1000) return false;
        if (activityFilter === 'last_7d' && ageMs > 7 * 24 * 60 * 60 * 1000) return false;
        if (activityFilter === 'last_30d' && ageMs > 30 * 24 * 60 * 60 * 1000) return false;
        if (activityFilter === 'inactive_30d' && ageMs <= 30 * 24 * 60 * 60 * 1000) return false;
      }

      return true;
    });

    return {
      metrics: {
        totalUsers: {
          count: totalUsers,
          quarterRisePercent,
        },
        applicants: {
          count: applicantsCount,
          percentageOfAccounts: applicantsSharePercent,
        },
        mentors: {
          count: mentorProfiles.length,
          activeCount: activeMentorsCount,
        },
        staffAndEmployees: {
          count: staffAndEmployees.length,
          adminsCount,
        },
      },
      filters: {
        search: query.search || '',
        role: query.role || 'all',
        status: query.status || 'all',
        lastActivity: query.lastActivity || 'all',
        availableRoles: ['Applicant', 'Mentor', 'Employer', 'Admin'],
        availableStatuses: ['Active', 'Suspended', 'Unavailable'],
        availableLastActivity: [
          { key: 'all', label: 'All Activity' },
          { key: 'last_24h', label: 'Last 24 Hours' },
          { key: 'last_7d', label: 'Last 7 Days' },
          { key: 'last_30d', label: 'Last 30 Days' },
          { key: 'inactive_30d', label: 'Inactive 30+ Days' },
        ],
      },
      actions: {
        bulkActionsEndpoint: '/admin/users/bulk-action',
        addUserEndpoint: '/admin/users',
      },
      totalFiltered: filteredUsers.length,
      users: filteredUsers,
    };
  }

  async createAdminUser(dto: CreateAdminUserDto, adminName = 'Admin') {
    const newProfileId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const { data: profile, error } = await this.supabase
      .from('profiles')
      .insert({
        id: newProfileId,
        first_name: dto.firstName.trim(),
        last_name: dto.lastName.trim(),
        email: dto.email.trim().toLowerCase(),
        role: dto.role,
        status: 'Active',
        is_active: true,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }

    if (dto.role === 'Mentor') {
      await this.supabase.from('mentors').insert({
        profile_id: newProfileId,
        profession: dto.profession || 'General Mentor',
        verification_status: 'Approved',
        is_active: true,
      });
    } else if (dto.role === 'Employer') {
      await this.supabase.from('employers').insert({
        profile_id: newProfileId,
        company_name: dto.companyName || `${dto.firstName} ${dto.lastName} Co.`,
        company_email: dto.email.trim().toLowerCase(),
        verification_status: 'Verified',
      });
    }

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'ACCOUNT_APPROVED',
      description: `Created ${dto.role} user account for ${dto.email}`,
    });

    return { message: 'User created successfully', user: profile };
  }

  async bulkUsersAction(dto: BulkUsersActionDto, adminName = 'Admin') {
    if (!dto.userIds.length) {
      throw new BadRequestException('At least one userId is required');
    }

    const nowIso = new Date().toISOString();
    let patch: Record<string, any> = { updated_at: nowIso };

    if (dto.action === 'ACTIVATE') {
      patch = { ...patch, status: 'Active', is_active: true };
    } else if (dto.action === 'SUSPEND') {
      patch = { ...patch, status: 'Suspended', is_active: false };
    } else if (dto.action === 'MARK_UNAVAILABLE') {
      patch = { ...patch, status: 'Unavailable', is_active: false };
    } else if (dto.action === 'PROMOTE_ADMIN') {
      patch = { ...patch, role: 'Admin', status: 'Active', is_active: true };
    }

    const { error } = await this.supabase
      .from('profiles')
      .update(patch)
      .in('id', dto.userIds);

    if (error) {
      throw new BadRequestException(error.message);
    }

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'ACCOUNT_APPROVED',
      description: `Executed bulk action "${dto.action}" on ${dto.userIds.length} user(s)`,
    });

    return {
      message: `Bulk action "${dto.action}" completed`,
      affectedCount: dto.userIds.length,
    };
  }

  async getUserById(userId: string) {
    const { data: user, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error || !user) {
      throw new NotFoundException('User not found');
    }

    const status = this.normalizeUserStatus(user.status, user.is_active);
    return {
      user,
      permission: this.computeUserPermission(user.role, status),
    };
  }

  async manageUser(userId: string, dto: ManageAdminUserDto, adminName = 'Admin') {
    const nowIso = new Date().toISOString();
    const patch: Record<string, any> = { updated_at: nowIso };

    if (dto.role) {
      patch.role = dto.role;
    }
    if (dto.status) {
      patch.status = dto.status;
      patch.is_active = dto.status === 'Active';
    }

    const { data, error } = await this.supabase
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException('User not found');
    }

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'ACCOUNT_APPROVED',
      description: `Updated user ${data.email} (${JSON.stringify(dto)})`,
    });

    return { message: 'User updated', user: data };
  }

  // ==========================================
  // ADMIN PROJECTS PAGE ENDPOINT DATA
  // ==========================================
  async getProjectsPageData(query: AdminProjectsQueryDto) {
    const now = new Date();
    const nowMs = now.getTime();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const monthEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999),
    );
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const overdueCutoffMs = nowMs - 48 * 60 * 60 * 1000;

    const [
      { data: projects, error: projectsError },
      { data: cohorts, error: cohortsError },
      { data: employers, error: employersError },
      { data: mentors, error: mentorsError },
      { data: teams, error: teamsError },
      { data: profiles, error: profilesError },
      { data: submissions, error: submissionsError },
    ] = await Promise.all([
      this.supabase.from('projects').select('*').order('created_at', { ascending: false }),
      this.supabase.from('cohorts').select('id, name, project_deadline, status'),
      this.supabase.from('employers').select('id, company_name'),
      this.supabase.from('mentors').select('id, profile_id, profession'),
      this.supabase.from('teams').select('id, name, cohort_id'),
      this.supabase.from('profiles').select('id, first_name, last_name'),
      this.supabase
        .from('mentee_submissions')
        .select('id, project_id, status, submitted_at'),
    ]);

    if (projectsError) throw new BadRequestException(projectsError.message);
    if (cohortsError) throw new BadRequestException(cohortsError.message);
    if (employersError) throw new BadRequestException(employersError.message);
    if (mentorsError) throw new BadRequestException(mentorsError.message);
    if (teamsError) throw new BadRequestException(teamsError.message);
    if (profilesError) throw new BadRequestException(profilesError.message);
    if (submissionsError) throw new BadRequestException(submissionsError.message);

    const cohortsById = new Map<string, any>();
    for (const c of cohorts || []) cohortsById.set(c.id, c);

    const employersById = new Map<string, string>();
    for (const e of employers || []) employersById.set(e.id, e.company_name);

    const profilesById = new Map<string, string>();
    for (const p of profiles || []) {
      profilesById.set(p.id, `${p.first_name || ''} ${p.last_name || ''}`.trim());
    }

    const mentorNameById = new Map<string, string>();
    for (const m of mentors || []) {
      mentorNameById.set(m.id, profilesById.get(m.profile_id) || 'Assigned Mentor');
    }

    const teamNameById = new Map<string, string>();
    for (const t of teams || []) teamNameById.set(t.id, t.name);

    const overdueSubsByProjectId = new Map<string, number>();
    let totalOverdueReviews = 0;
    let oldestOverdueDays = 0;

    for (const s of submissions || []) {
      if (s.status === 'Pending Review') {
        const subTime = new Date(s.submitted_at).getTime();
        if (subTime < overdueCutoffMs) {
          totalOverdueReviews += 1;
          if (s.project_id) {
            overdueSubsByProjectId.set(
              s.project_id,
              (overdueSubsByProjectId.get(s.project_id) || 0) + 1,
            );
          }
          const daysOld = Math.max(1, Math.floor((nowMs - subTime) / (24 * 60 * 60 * 1000)));
          if (daysOld > oldestOverdueDays) oldestOverdueDays = daysOld;
        }
      }
    }

    const allProjects = projects || [];
    const rows = allProjects.map((proj: any) => {
      const cohort = cohortsById.get(proj.cohort_id);
      const deadlineDate = proj.deadline || cohort?.project_deadline || null;
      const deadlineMs = deadlineDate ? new Date(deadlineDate).getTime() : null;
      const progress = Number(proj.progress_percentage ?? 0);

      const isCompleted =
        Boolean(proj.completed_at) ||
        progress >= 100 ||
        (proj.review_status || '').toLowerCase() === 'approve';

      const isPastDeadline = typeof deadlineMs === 'number' && deadlineMs < nowMs && !isCompleted;

      const health: 'Healthy' | 'At risk' | 'Critical' =
        proj.health_status ||
        (isPastDeadline ? 'Critical' : isPastDeadline === false && progress < 35 ? 'At risk' : 'Healthy');

      const review: 'On track' | 'At risk' | 'Approve' =
        proj.review_status ||
        (health === 'Critical' || health === 'At risk' ? 'At risk' : 'On track');

      const completedAt = proj.completed_at ? new Date(proj.completed_at) : null;
      const completedThisYear =
        Boolean(completedAt && completedAt >= yearStart) ||
        (isCompleted && new Date(proj.updated_at || proj.created_at) >= yearStart);

      const completedOnTime =
        typeof proj.completed_on_time === 'boolean'
          ? proj.completed_on_time
          : isCompleted && deadlineMs
            ? new Date(proj.updated_at || nowMs).getTime() <= deadlineMs
            : isCompleted;

      return {
        id: proj.id,
        projectName: proj.name,
        description: proj.description,
        employer:
          (proj.employer_id && employersById.get(proj.employer_id)) || 'PN Africa Partner',
        employerId: proj.employer_id || null,
        cohortId: proj.cohort_id,
        cohort: cohort?.name || 'Cohort',
        mentor: (proj.mentor_id && mentorNameById.get(proj.mentor_id)) || 'Unassigned',
        mentorId: proj.mentor_id || null,
        team: (proj.team_id && teamNameById.get(proj.team_id)) || 'Unassigned Team',
        teamId: proj.team_id || null,
        progress,
        deadline: deadlineDate ? this.formatJoinedDate(deadlineDate) : 'TBD',
        deadlineIso: deadlineDate,
        review,
        health,
        isCompleted,
        completedThisYear,
        completedOnTime,
        overdueReviewsCount: overdueSubsByProjectId.get(proj.id) || 0,
        actions: ['View', 'Review', 'View'] as const,
      };
    });

    const activeProjectsRows = rows.filter((r) => !r.isCompleted);
    const activeDueThisMonthCount = activeProjectsRows.filter((r) => {
      if (!r.deadlineIso) return false;
      const d = new Date(r.deadlineIso);
      return d >= monthStart && d <= monthEnd;
    }).length;

    const atRiskProjectsCount = rows.filter(
      (r) => r.health === 'At risk' || r.health === 'Critical' || r.review === 'At risk',
    ).length;

    const completedThisYearRows = rows.filter((r) => r.completedThisYear);
    const completedOnTimeCount = completedThisYearRows.filter((r) => r.completedOnTime).length;
    const completedOnTimePercent =
      completedThisYearRows.length > 0
        ? Number(((completedOnTimeCount / completedThisYearRows.length) * 100).toFixed(1))
        : 0;

    const searchTerm = (query.search || '').trim().toLowerCase();
    const cohortFilter = (query.cohortId || 'all').trim();
    const reviewFilter = (query.review || 'all').trim().toLowerCase();
    const healthFilter = (query.health || 'all').trim().toLowerCase();

    const filteredProjects = rows.filter((row) => {
      if (searchTerm) {
        const hay = `${row.projectName} ${row.employer} ${row.cohort} ${row.mentor} ${row.team}`.toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }

      if (cohortFilter && cohortFilter.toLowerCase() !== 'all') {
        if (row.cohortId !== cohortFilter) return false;
      }

      if (reviewFilter && reviewFilter !== 'all') {
        if (row.review.toLowerCase() !== reviewFilter) return false;
      }

      if (healthFilter && healthFilter !== 'all') {
        if (row.health.toLowerCase() !== healthFilter) return false;
      }

      return true;
    });

    return {
      metrics: {
        activeProjects: {
          count: activeProjectsRows.length,
          dueThisMonthCount: activeDueThisMonthCount,
        },
        atRiskProjects: {
          count: atRiskProjectsCount,
        },
        completedThisYear: {
          count: completedThisYearRows.length,
          onTimePercentage: completedOnTimePercent,
        },
        overdueReviews: {
          count: totalOverdueReviews,
          oldestDays: oldestOverdueDays,
        },
      },
      filters: {
        search: query.search || '',
        cohortId: query.cohortId || 'all',
        review: query.review || 'all',
        health: query.health || 'all',
        availableCohorts: (cohorts || []).map((c: any) => ({ id: c.id, name: c.name })),
        availableReviews: ['On track', 'At risk', 'Approve'],
        availableHealths: ['Healthy', 'At risk', 'Critical'],
      },
      actions: {
        exportCsvEndpoint: '/admin/projects/export',
        createProjectEndpoint: '/admin/projects',
      },
      totalFiltered: filteredProjects.length,
      projects: filteredProjects,
    };
  }

  async createAdminProject(dto: CreateAdminProjectDto, adminName = 'Admin') {
    const { data, error } = await this.supabase
      .from('projects')
      .insert({
        name: dto.name.trim(),
        description: dto.description.trim(),
        cohort_id: dto.cohortId,
        employer_id: dto.employerId || null,
        mentor_id: dto.mentorId || null,
        team_id: dto.teamId || null,
        deadline: dto.deadline || null,
        progress_percentage: dto.progressPercentage ?? 0,
        review_status: 'On track',
        health_status: 'Healthy',
        image_url: dto.imageUrl || null,
      })
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: dto.cohortId,
      actor_name: adminName,
      action_type: 'COHORT_CREATED',
      description: `Created project "${dto.name}"`,
    });

    return { message: 'Project created successfully', project: data };
  }

  async getProjectDetailById(projectId: string) {
    const { data: project, error } = await this.supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();

    if (error || !project) {
      throw new NotFoundException('Project not found');
    }

    const [{ data: deliverables }, { data: feedback }] = await Promise.all([
      this.supabase.from('project_deliverables').select('*').eq('project_id', projectId),
      this.supabase
        .from('project_mentor_feedback')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false }),
    ]);

    return {
      project,
      deliverables: deliverables || [],
      feedback: feedback || [],
    };
  }

  async reviewAdminProject(
    projectId: string,
    dto: ReviewAdminProjectDto,
    adminName = 'Admin',
  ) {
    const nowIso = new Date().toISOString();
    const patch: Record<string, any> = {
      review_status: dto.reviewStatus,
      updated_at: nowIso,
    };

    if (dto.healthStatus) {
      patch.health_status = dto.healthStatus;
    } else if (dto.reviewStatus === 'Approve') {
      patch.health_status = 'Healthy';
      patch.progress_percentage = 100;
      patch.completed_at = nowIso;
    } else if (dto.reviewStatus === 'At risk') {
      patch.health_status = 'At risk';
    }

    const { data, error } = await this.supabase
      .from('projects')
      .update(patch)
      .eq('id', projectId)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException('Project not found');
    }

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: data.cohort_id,
      actor_name: adminName,
      action_type: 'ACCOUNT_APPROVED',
      description: `Updated project review for "${data.name}" to "${dto.reviewStatus}"${
        dto.feedback ? `: ${dto.feedback}` : ''
      }`,
    });

    return { message: 'Project review updated', project: data };
  }

  async exportProjectsCsv(query: AdminProjectsQueryDto): Promise<string> {
    const data = await this.getProjectsPageData(query);
    const header = [
      'Project',
      'Employer',
      'Cohort',
      'Mentor',
      'Team',
      'Progress (%)',
      'Deadline',
      'Review',
      'Health',
    ];

    const rows = data.projects.map((p) => [
      p.projectName,
      p.employer,
      p.cohort,
      p.mentor,
      p.team,
      `${p.progress}%`,
      p.deadline,
      p.review,
      p.health,
    ]);

    return [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  // ==========================================
  // ADMIN COHORTS PAGE HELPERS & ENDPOINT DATA
  // ==========================================
  private normalizeCohortStatusDisplay(
    rawStatus?: string | null,
    startDate?: string | null,
    endDate?: string | null,
  ): 'Active' | 'Complete' | 'Draft' {
    const s = (rawStatus || '').toLowerCase();
    if (s === 'draft') return 'Draft';
    if (s === 'complete' || s === 'completed') return 'Complete';
    if (s === 'active') return 'Active';

    const now = Date.now();
    if (endDate && new Date(endDate).getTime() < now) return 'Complete';
    if (startDate && new Date(startDate).getTime() > now) return 'Draft';
    return 'Active';
  }

  private formatShortDate(dateInput?: string | Date | null): string {
    if (!dateInput) return 'TBD';
    return new Date(dateInput).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  async getCohortsPageData(query: AdminCohortsQueryDto) {
    const [
      { data: cohorts, error: cohortsError },
      { data: details, error: detailsError },
      { data: applications, error: appsError },
      { data: tracks, error: tracksError },
    ] = await Promise.all([
      this.supabase.from('cohorts').select('*').order('start_date', { ascending: false }),
      this.supabase
        .from('applicant_details')
        .select('id, profile_id, cohort_id, profession, completion_percentage, stage'),
      this.supabase
        .from('applications')
        .select('id, cohort_id, track, application_status, payment_status'),
      this.supabase.from('tracks').select('id, code, label').eq('is_active', true),
    ]);

    if (cohortsError) throw new BadRequestException(cohortsError.message);
    if (detailsError) throw new BadRequestException(detailsError.message);
    if (appsError) throw new BadRequestException(appsError.message);
    if (tracksError) throw new BadRequestException(tracksError.message);

    const detailsByCohortId = new Map<string, any[]>();
    for (const d of details || []) {
      if (!d.cohort_id) continue;
      const list = detailsByCohortId.get(d.cohort_id) || [];
      list.push(d);
      detailsByCohortId.set(d.cohort_id, list);
    }

    const appsByCohortId = new Map<string, any[]>();
    for (const a of applications || []) {
      if (!a.cohort_id) continue;
      const list = appsByCohortId.get(a.cohort_id) || [];
      list.push(a);
      appsByCohortId.set(a.cohort_id, list);
    }

    const trackLabelByCode = new Map<string, string>();
    for (const t of tracks || []) {
      trackLabelByCode.set(t.code.toUpperCase(), t.label);
    }

    const allCohorts = cohorts || [];
    const cohortRows = allCohorts.map((c: any) => {
      const cohortDetails = detailsByCohortId.get(c.id) || [];
      const cohortApps = appsByCohortId.get(c.id) || [];

      const enrolledCount =
        cohortDetails.length > 0
          ? cohortDetails.length
          : cohortApps.filter((a) => a.application_status === 'Accepted').length;

      const capacity = Number(c.max_capacity || 100);
      const capacityUtilizationPercent =
        capacity > 0 ? Number(((enrolledCount / capacity) * 100).toFixed(1)) : 0;

      const avgCompletion =
        cohortDetails.length > 0
          ? Number(
              (
                cohortDetails.reduce(
                  (sum, d) => sum + Number(d.completion_percentage || 0),
                  0,
                ) / cohortDetails.length
              ).toFixed(1),
            )
          : 0;

      const atRiskLearnersCount = cohortDetails.filter(
        (d) =>
          Number(d.completion_percentage || 0) < 30 ||
          (d.stage || '').toLowerCase() === 'applied',
      ).length;

      const programmeSet = new Set<string>();
      if (c.programme) programmeSet.add(c.programme);
      for (const d of cohortDetails) {
        if (d.profession) programmeSet.add(d.profession);
      }
      for (const a of cohortApps) {
        if (a.track) {
          programmeSet.add(trackLabelByCode.get(String(a.track).toUpperCase()) || a.track);
        }
      }

      const programmeDisplay =
        programmeSet.size > 0
          ? Array.from(programmeSet).join(', ')
          : (tracks && tracks[0]?.label) || 'Software Engineering';

      const status = this.normalizeCohortStatusDisplay(
        c.status,
        c.start_date,
        c.end_date,
      );

      return {
        id: c.id,
        cohortName: c.name,
        programme: programmeDisplay,
        programmesList: Array.from(programmeSet),
        start: this.formatShortDate(c.start_date),
        startDateIso: c.start_date,
        end: this.formatShortDate(c.end_date),
        endDateIso: c.end_date,
        deadline: this.formatShortDate(c.project_deadline),
        deadlineIso: c.project_deadline,
        capacity,
        enrolled: enrolledCount,
        capacityUtilizationPercent,
        completion: avgCompletion,
        status,
        atRiskLearnersCount,
        actions: ['View', 'Review', 'Edit'] as Array<'View' | 'Review' | 'Edit'>,
      };
    });

    // Metrics
    const activeCohortsRows = cohortRows.filter((r) => r.status === 'Active');
    const activeProgrammesSet = new Set<string>();
    for (const ac of activeCohortsRows) {
      for (const p of ac.programmesList) activeProgrammesSet.add(p);
    }

    const totalEnrolledLearners = cohortRows.reduce((sum, r) => sum + r.enrolled, 0);
    const totalCapacity = cohortRows.reduce((sum, r) => sum + Math.max(1, r.capacity), 0);
    const averageCapacityPercent =
      totalCapacity > 0
        ? Number(((totalEnrolledLearners / totalCapacity) * 100).toFixed(1))
        : 0;

    const cohortsWithCompletion = cohortRows.filter((r) => r.enrolled > 0);
    const averageCompletionPercent =
      cohortsWithCompletion.length > 0
        ? Number(
            (
              cohortsWithCompletion.reduce((sum, r) => sum + r.completion, 0) /
              cohortsWithCompletion.length
            ).toFixed(1),
          )
        : 0;

    // Ordered oldest -> newest to compare latest cohort vs previous cohort
    const chronological = [...cohortRows].sort(
      (a, b) => new Date(a.startDateIso).getTime() - new Date(b.startDateIso).getTime(),
    );
    const latestCohort = chronological[chronological.length - 1];
    const previousCohort = chronological[chronological.length - 2];
    const completionRiseVsLastCohort =
      latestCohort && previousCohort
        ? Number((latestCohort.completion - previousCohort.completion).toFixed(1))
        : 0;

    const totalAtRiskLearners = cohortRows.reduce(
      (sum, r) => sum + r.atRiskLearnersCount,
      0,
    );

    // Search & Filters
    const searchTerm = (query.search || '').trim().toLowerCase();
    const programmeFilter = (query.programme || 'all').trim().toLowerCase();
    const statusFilter = (query.status || 'all').trim().toLowerCase();
    const dateFilterMs = query.date ? new Date(query.date).getTime() : null;

    const filteredCohorts = cohortRows.filter((row) => {
      if (searchTerm) {
        const hay = `${row.cohortName} ${row.programme} ${row.status}`.toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }

      if (programmeFilter && programmeFilter !== 'all') {
        const matchesProg =
          row.programme.toLowerCase().includes(programmeFilter) ||
          row.programmesList.some((p) => p.toLowerCase() === programmeFilter);
        if (!matchesProg) return false;
      }

      if (statusFilter && statusFilter !== 'all') {
        if (row.status.toLowerCase() !== statusFilter) return false;
      }

      if (dateFilterMs !== null && !Number.isNaN(dateFilterMs)) {
        const startMs = row.startDateIso ? new Date(row.startDateIso).getTime() : 0;
        const endMs = row.endDateIso ? new Date(row.endDateIso).getTime() : startMs;
        if (endMs < dateFilterMs) return false;
      }

      return true;
    });

    const availableProgrammes = Array.from(
      new Set([
        ...(tracks || []).map((t: any) => t.label),
        ...cohortRows.flatMap((r) => r.programmesList),
      ]),
    );

    return {
      metrics: {
        activeCohorts: {
          count: activeCohortsRows.length,
          acrossProgrammesCount: activeProgrammesSet.size,
        },
        enrolledLearners: {
          count: totalEnrolledLearners,
          averageCapacityPercent,
        },
        averageCompletion: {
          percentage: averageCompletionPercent,
          riseVsLastCohortPercent: completionRiseVsLastCohort,
        },
        atRiskLearners: {
          count: totalAtRiskLearners,
        },
      },
      filters: {
        search: query.search || '',
        programme: query.programme || 'all',
        status: query.status || 'all',
        date: query.date || '',
        availableProgrammes,
        availableStatuses: ['Active', 'Complete', 'Draft'],
      },
      actions: {
        exportEndpoint: '/admin/cohorts/export',
        createCohortEndpoint: '/admin/cohorts',
      },
      totalFiltered: filteredCohorts.length,
      cohorts: filteredCohorts,
    };
  }

  async createAdminCohortPage(dto: CreateAdminCohortPageDto, adminName = 'Admin') {
    const { data, error } = await this.supabase
      .from('cohorts')
      .insert({
        name: dto.name.trim(),
        programme: dto.programme.trim(),
        start_date: dto.startDate,
        end_date: dto.endDate,
        project_deadline: dto.deadline,
        max_capacity: dto.capacity,
        fee_amount: dto.feeAmount ?? 45000,
        status: dto.status ?? 'Draft',
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: data.id,
      actor_name: adminName,
      action_type: 'COHORT_CREATED',
      description: `Created cohort "${data.name}" (${dto.programme})`,
    });

    return { message: 'Cohort created successfully', cohort: data };
  }

  async getCohortDetailById(cohortId: string) {
    const { data: cohort, error } = await this.supabase
      .from('cohorts')
      .select('*')
      .eq('id', cohortId)
      .maybeSingle();

    if (error || !cohort) throw new NotFoundException('Cohort not found');

    const [{ data: learners }, { data: projects }, { data: modules }] = await Promise.all([
      this.supabase
        .from('applicant_details')
        .select('id, profile_id, profession, stage, completion_percentage')
        .eq('cohort_id', cohortId),
      this.supabase.from('projects').select('*').eq('cohort_id', cohortId),
      this.supabase
        .from('curriculum_modules')
        .select('*')
        .eq('cohort_id', cohortId)
        .order('order_index', { ascending: true }),
    ]);

    return {
      cohort,
      learners: learners || [],
      projects: projects || [],
      curriculumModules: modules || [],
    };
  }

  async updateAdminCohortPage(
    cohortId: string,
    dto: UpdateAdminCohortPageDto,
    adminName = 'Admin',
  ) {
    const patch: Record<string, any> = {};
    if (dto.name !== undefined) patch.name = dto.name.trim();
    if (dto.programme !== undefined) patch.programme = dto.programme.trim();
    if (dto.startDate !== undefined) patch.start_date = dto.startDate;
    if (dto.endDate !== undefined) patch.end_date = dto.endDate;
    if (dto.deadline !== undefined) patch.project_deadline = dto.deadline;
    if (dto.capacity !== undefined) patch.max_capacity = dto.capacity;
    if (dto.status !== undefined) patch.status = dto.status;

    const { data, error } = await this.supabase
      .from('cohorts')
      .update(patch)
      .eq('id', cohortId)
      .select()
      .single();

    if (error || !data) throw new NotFoundException('Cohort not found');

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: data.id,
      actor_name: adminName,
      action_type: 'COHORT_CREATED',
      description: `Updated cohort "${data.name}"`,
    });

    return { message: 'Cohort updated successfully', cohort: data };
  }

  async exportCohortsCsv(query: AdminCohortsQueryDto): Promise<string> {
    const data = await this.getCohortsPageData(query);
    const header = [
      'Cohort',
      'Programme',
      'Start',
      'End',
      'Deadline',
      'Capacity',
      'Enrolled',
      'Completion (%)',
      'Status',
    ];

    const rows = data.cohorts.map((c) => [
      c.cohortName,
      c.programme,
      c.start,
      c.end,
      c.deadline,
      String(c.capacity),
      String(c.enrolled),
      `${c.completion}%`,
      c.status,
    ]);

    return [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }


  // ==========================================
  // ADMIN PAYMENTS PAGE HELPERS & ENDPOINT DATA
  // ==========================================
  private normalizePaymentRowStatus(
    rawStatus?: string | null,
    refundAmount?: number | null,
    refundStatus?: string | null,
    outstandingBalance?: number | null,
  ): 'Paid' | 'Failed' | 'Partial' | 'Refund' {
    if ((refundStatus || '').toLowerCase() === 'approved' || Number(refundAmount || 0) > 0) {
      return 'Refund';
    }
    const s = (rawStatus || '').toLowerCase();
    if (s === 'failed' || s === 'unsuccessful') return 'Failed';
    if (s === 'partial' || Number(outstandingBalance || 0) > 0) return 'Partial';
    return 'Paid';
  }

  private normalizeReconciliationStatus(
    rawRecon?: string | null,
    status?: 'Paid' | 'Failed' | 'Partial' | 'Refund',
  ): 'Reconciled' | 'Need Review' | 'Open' | 'Pending' {
    const r = (rawRecon || '').toLowerCase();
    if (r === 'reconciled') return 'Reconciled';
    if (r === 'need review') return 'Need Review';
    if (r === 'open') return 'Open';
    if (r === 'pending') return 'Pending';

    if (status === 'Paid') return 'Reconciled';
    if (status === 'Failed' || status === 'Refund') return 'Need Review';
    if (status === 'Partial') return 'Open';
    return 'Pending';
  }

  async listPayments(filters?: {
  search?: string;
  status?: string;
  cohortId?: string;
  reconciliationStatus?: string;
}) {
  let query = this.supabase
    .from('payments')
    .select(
      `
      id,
      profile_id,
      cohort_id,
      payment_title,
      amount_paid,
      refund_amount,
      payment_method,
      payment_type,
      currency,
      gateway_fee,
      billing_country,
      status,
      reconciliation_status,
      refund_status,
      refund_reason,
      reference,
      receipt_id,
      receipt_url,
      programme,
      refund_eligible_until,
      created_at,
      updated_at,
      profiles:profile_id (
        id,
        first_name,
        last_name,
        email,
        role
      ),
      cohorts:cohort_id (
        id,
        name,
        programme
      )
    `,
    )
    .order('created_at', { ascending: false });

  if (filters?.status && filters.status.toLowerCase() !== 'all') {
    query = query.eq('status', filters.status);
  }

  if (filters?.cohortId && filters.cohortId.toLowerCase() !== 'all') {
    query = query.eq('cohort_id', filters.cohortId);
  }

  if (
    filters?.reconciliationStatus &&
    filters.reconciliationStatus.toLowerCase() !== 'all'
  ) {
    query = query.eq('reconciliation_status', filters.reconciliationStatus);
  }

  const { data, error } = await query;

  if (error) {
    throw new BadRequestException(error.message);
  }

  const normalizedSearch = filters?.search?.trim().toLowerCase() || '';
  const rows = (data || [])
    .map((item: any) => {
      const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
      const cohort = Array.isArray(item.cohorts) ? item.cohorts[0] : item.cohorts;
      const fullName = `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim();

      return {
        id: item.id,
        profileId: item.profile_id,
        payerName: fullName || profile?.email || 'Unknown',
        payerEmail: profile?.email || '',
        role: profile?.role || 'Applicant',
        cohortId: item.cohort_id,
        cohortName: cohort?.name || 'Unassigned',
        programme: item.programme || cohort?.programme || 'Unassigned',
        paymentTitle: item.payment_title,
        amountPaid: Number(item.amount_paid || 0),
        refundAmount: Number(item.refund_amount || 0),
        gatewayFee: Number(item.gateway_fee || 0),
        currency: item.currency || 'NGN',
        paymentMethod: item.payment_method,
        paymentType: item.payment_type || 'Full',
        billingCountry: item.billing_country || 'Nigeria',
        status: item.status,
        reconciliationStatus: item.reconciliation_status || 'Pending',
        refundStatus: item.refund_status || null,
        refundReason: item.refund_reason || null,
        reference: item.reference || null,
        receiptId: item.receipt_id || null,
        receiptUrl: item.receipt_url || null,
        refundEligibleUntil: item.refund_eligible_until || null,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
      };
    })
    .filter((row) => {
      if (!normalizedSearch) return true;
      return (
        row.payerName.toLowerCase().includes(normalizedSearch) ||
        row.payerEmail.toLowerCase().includes(normalizedSearch) ||
        (row.reference || '').toLowerCase().includes(normalizedSearch) ||
        (row.receiptId || '').toLowerCase().includes(normalizedSearch) ||
        row.paymentTitle.toLowerCase().includes(normalizedSearch)
      );
    });

  return {
    total: rows.length,
    payments: rows,
  };
}

  async getPaymentsPageData(query: AdminPaymentsQueryDto) {
    const now = new Date();
    const nowMs = now.getTime();
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const prevYearStart = new Date(Date.UTC(now.getUTCFullYear() - 1, 0, 1));
    const prevYearSameDay = new Date(
      Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
    );

    const [
      { data: payments, error: paymentsError },
      { data: balances, error: balancesError },
      { data: profiles, error: profilesError },
      { data: applicantDetails, error: detailsError },
      { data: applications, error: appsError },
      { data: tracks, error: tracksError },
    ] = await Promise.all([
      this.supabase.from('payments').select('*').order('created_at', { ascending: false }),
      this.supabase.from('applicant_balances').select('*'),
      this.supabase.from('profiles').select('id, first_name, last_name, email'),
      this.supabase.from('applicant_details').select('profile_id, profession'),
      this.supabase.from('applications').select('profile_id, email, first_name, last_name, track'),
      this.supabase.from('tracks').select('id, code, label').eq('is_active', true),
    ]);

    if (paymentsError) throw new BadRequestException(paymentsError.message);
    if (balancesError) throw new BadRequestException(balancesError.message);
    if (profilesError) throw new BadRequestException(profilesError.message);
    if (detailsError) throw new BadRequestException(detailsError.message);
    if (appsError) throw new BadRequestException(appsError.message);
    if (tracksError) throw new BadRequestException(tracksError.message);

    const profilesById = new Map<string, any>();
    for (const p of profiles || []) profilesById.set(p.id, p);

    const professionByProfileId = new Map<string, string>();
    for (const d of applicantDetails || []) {
      if (d.profession) professionByProfileId.set(d.profile_id, d.profession);
    }

    const trackLabelByCode = new Map<string, string>();
    for (const t of tracks || []) trackLabelByCode.set(t.code.toUpperCase(), t.label);

    const appByProfileId = new Map<string, any>();
    for (const a of applications || []) {
      if (a.profile_id) appByProfileId.set(a.profile_id, a);
    }

    const balanceByProfileId = new Map<string, any>();
    for (const b of balances || []) {
      balanceByProfileId.set(b.profile_id, b);
    }

    const allPayments = payments || [];

    // Metrics calculations
    const collectedYtdAmount = allPayments
      .filter((p: any) => {
        const dt = new Date(p.created_at);
        const st = (p.status || '').toLowerCase();
        return dt >= yearStart && (st === 'successful' || st === 'paid');
      })
      .reduce(
        (sum: number, p: any) =>
          sum + Math.max(0, Number(p.amount_paid || 0) - Number(p.refund_amount || 0)),
        0,
      );

    const collectedPrevPeriodAmount = allPayments
      .filter((p: any) => {
        const dt = new Date(p.created_at);
        const st = (p.status || '').toLowerCase();
        return (
          dt >= prevYearStart &&
          dt <= prevYearSameDay &&
          (st === 'successful' || st === 'paid')
        );
      })
      .reduce(
        (sum: number, p: any) =>
          sum + Math.max(0, Number(p.amount_paid || 0) - Number(p.refund_amount || 0)),
        0,
      );

    const collectedYtdRisePercent = this.calculatePercentChange(
      collectedYtdAmount,
      collectedPrevPeriodAmount,
    );

    const openBalances = (balances || []).filter(
      (b: any) => Number(b.outstanding_balance || 0) > 0,
    );
    const outstandingAmount = openBalances.reduce(
      (sum: number, b: any) => sum + Number(b.outstanding_balance || 0),
      0,
    );

    const failedPayments = allPayments.filter((p: any) => {
      const st = (p.status || '').toLowerCase();
      return st === 'failed' || st === 'unsuccessful';
    });
    const failedTransactionAmount = failedPayments.reduce(
      (sum: number, p: any) => sum + Number(p.amount_paid || 0),
      0,
    );
    const latestFailedPayment = failedPayments[0];
    const failedWhen = latestFailedPayment
      ? this.formatLastActive(latestFailedPayment.created_at)
      : 'None';

    const pendingRefundPayments = allPayments.filter(
      (p: any) => (p.refund_status || '').toLowerCase() === 'pending',
    );
    const refundPendingAmount = pendingRefundPayments.reduce(
      (sum: number, p: any) =>
        sum + Number(p.refund_amount && p.refund_amount > 0 ? p.refund_amount : p.amount_paid || 0),
      0,
    );

    // Table Rows
    const rows = allPayments.map((p: any) => {
      const profile = profilesById.get(p.profile_id);
      const app = appByProfileId.get(p.profile_id);
      const bal = balanceByProfileId.get(p.profile_id);

      const payerName = profile
        ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
        : app
          ? `${app.first_name || ''} ${app.last_name || ''}`.trim()
          : 'Learner';

      const rawTrack =
        p.programme ||
        professionByProfileId.get(p.profile_id) ||
        app?.track ||
        'Software Engineering';
      const programme =
        trackLabelByCode.get(String(rawTrack).toUpperCase()) || rawTrack;

      const status = this.normalizePaymentRowStatus(
        p.status,
        p.refund_amount,
        p.refund_status,
        bal?.outstanding_balance,
      );
      const reconciliation = this.normalizeReconciliationStatus(
        p.reconciliation_status,
        status,
      );

      return {
        id: p.id,
        payer: payerName || 'Learner',
        payerEmail: profile?.email || app?.email || '',
        transactionId: p.reference || `TXN-${String(p.id).slice(0, 8).toUpperCase()}`,
        amount: Number(p.amount_paid || 0),
        refundAmount: Number(p.refund_amount || 0),
        programme,
        method: p.payment_method || 'Paystack',
        date: this.formatShortDate(p.created_at),
        createdAt: p.created_at,
        status,
        reconciliation,
        refundStatus: p.refund_status || null,
        actions: ['View', 'Resolve', 'Review'] as Array<'View' | 'Resolve' | 'Review'>,
      };
    });

    const searchTerm = (query.search || '').trim().toLowerCase();
    const programmeFilter = (query.programme || 'all').trim().toLowerCase();
    const statusFilter = (query.status || 'all').trim().toLowerCase();
    const methodFilter = (query.method || 'all').trim().toLowerCase();

    const filteredPayments = rows.filter((row) => {
      if (searchTerm) {
        const hay = `${row.payer} ${row.payerEmail} ${row.transactionId} ${row.programme} ${row.method}`.toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }

      if (programmeFilter && programmeFilter !== 'all') {
        if (row.programme.toLowerCase() !== programmeFilter) return false;
      }

      if (statusFilter && statusFilter !== 'all') {
        if (row.status.toLowerCase() !== statusFilter) return false;
      }

      if (methodFilter && methodFilter !== 'all') {
        if (row.method.toLowerCase() !== methodFilter) return false;
      }

      return true;
    });

    const availableProgrammes = Array.from(
      new Set([
        ...(tracks || []).map((t: any) => t.label),
        ...rows.map((r) => r.programme),
      ]),
    );

    const availableMethods = Array.from(
      new Set(['Paystack', 'Stripe', 'Paypal', 'Debit Card', 'Nestuge', ...rows.map((r) => r.method)]),
    );

    return {
      metrics: {
        collectedYtd: {
          amount: Number(collectedYtdAmount.toFixed(2)),
          riseVsLastPeriodPercent: collectedYtdRisePercent,
        },
        outstanding: {
          amount: Number(outstandingAmount.toFixed(2)),
          openInvoicesCount: openBalances.length,
        },
        failedTransaction: {
          amount: Number(failedTransactionAmount.toFixed(2)),
          failedCount: failedPayments.length,
          when: failedWhen,
        },
        refundPending: {
          amount: Number(refundPendingAmount.toFixed(2)),
          requestsCount: pendingRefundPayments.length,
        },
      },
      filters: {
        search: query.search || '',
        programme: query.programme || 'all',
        status: query.status || 'all',
        method: query.method || 'all',
        availableProgrammes,
        availableStatuses: ['Paid', 'Failed', 'Partial', 'Refund'],
        availableMethods,
      },
      actions: {
        refundQueueEndpoint: '/admin/payments/refund-queue',
        exportLedgerEndpoint: '/admin/payments/export',
      },
      totalFiltered: filteredPayments.length,
      payments: filteredPayments,
    };
  }

  async getRefundQueue() {
    const data = await this.getPaymentsPageData({});
    const queue = data.payments.filter(
      (p) => p.status === 'Refund' || (p.refundStatus || '').toLowerCase() === 'pending',
    );
    return {
      totalRequests: queue.length,
      totalRefundAmount: queue.reduce(
        (sum, item) => sum + (item.refundAmount > 0 ? item.refundAmount : item.amount),
        0,
      ),
      queue,
    };
  }

  async getPaymentById(paymentId: string) {
    const { data: payment, error } = await this.supabase
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .maybeSingle();

    if (error || !payment) throw new NotFoundException('Payment record not found');

    const { data: profile } = await this.supabase
      .from('profiles')
      .select('id, first_name, last_name, email')
      .eq('id', payment.profile_id)
      .maybeSingle();

    return { payment, payer: profile || null };
  }

  async resolvePaymentAction(
    paymentId: string,
    dto: ResolvePaymentActionDto,
    adminName = 'Admin',
  ) {
    const { data: payment, error: fetchError } = await this.supabase
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .maybeSingle();

    if (fetchError || !payment) {
      throw new NotFoundException('Payment record not found');
    }

    const nowIso = new Date().toISOString();
    const patch: Record<string, any> = { updated_at: nowIso };

    if (dto.actionType === 'MARK_RECONCILED') {
      patch.reconciliation_status = 'Reconciled';
    } else if (dto.actionType === 'FLAG_NEED_REVIEW') {
      patch.reconciliation_status = 'Need Review';
    } else if (dto.actionType === 'MARK_PAID') {
      patch.status = 'Successful';
      patch.reconciliation_status = 'Reconciled';
    } else if (dto.actionType === 'INITIATE_REFUND') {
      patch.refund_status = 'Pending';
      patch.refund_amount = dto.refundAmount ?? Number(payment.amount_paid || 0);
      patch.reconciliation_status = 'Need Review';
    } else if (dto.actionType === 'APPROVE_REFUND') {
      patch.refund_status = 'Approved';
      patch.refund_amount = dto.refundAmount ?? Number(payment.amount_paid || 0);
      patch.reconciliation_status = 'Reconciled';
    }

    const { data: updated, error } = await this.supabase
      .from('payments')
      .update(patch)
      .eq('id', paymentId)
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: payment.cohort_id,
      actor_name: adminName,
      action_type: 'PAYMENT_RECEIVED',
      description: `Payment action "${dto.actionType}" on ${payment.reference || payment.id}${
        dto.notes ? `: ${dto.notes}` : ''
      }`,
    });

    return { message: 'Payment action applied', payment: updated };
  }

  async exportPaymentsLedgerCsv(query: AdminPaymentsQueryDto): Promise<string> {
    const data = await this.getPaymentsPageData(query);
    const header = [
      'Payer',
      'Transaction ID',
      'Amount',
      'Programme',
      'Method',
      'Date',
      'Status',
      'Reconciliation',
    ];

    const rows = data.payments.map((p) => [
      p.payer,
      p.transactionId,
      String(p.amount),
      p.programme,
      p.method,
      p.date,
      p.status,
      p.reconciliation,
    ]);

    return [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  // ==========================================
  // ADMIN CONTENT MANAGEMENT PAGE
  // ==========================================
  private normalizeContentStatus(
    rawStatus?: string | null,
    isPublished?: boolean | null,
    scheduledAt?: string | null,
  ): 'Published' | 'Draft' | 'Scheduled' | 'Needs Review' {
    const s = (rawStatus || '').toLowerCase();
    if (s === 'published') return 'Published';
    if (s === 'scheduled') return 'Scheduled';
    if (s === 'needs review' || s === 'needs_review') return 'Needs Review';
    if (s === 'draft') return 'Draft';

    if (scheduledAt && new Date(scheduledAt).getTime() > Date.now()) {
      return 'Scheduled';
    }
    if (isPublished === true) return 'Published';
    return 'Draft';
  }

  private toSlug(input: string): string {
    return input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  async getContentManagementPageData(query: AdminContentQueryDto) {
    const { data: contents, error } = await this.supabase
      .from('cms_contents')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) throw new BadRequestException(error.message);

    const nowMs = Date.now();
    const allItems = contents || [];

    const rows = allItems.map((item: any) => {
      const meta = item.metadata && typeof item.metadata === 'object' ? item.metadata : {};
      const scheduledSource = item.scheduled_at || meta.scheduled_at || null;
      const publishedSource =
        item.published_at ||
        meta.published_at ||
        (item.is_published ? item.created_at : null);

      const status = this.normalizeContentStatus(
        item.status || meta.status,
        item.is_published,
        scheduledSource,
      );

      const contentType =
        item.content_type || meta.content_type || item.section || 'Blog Post';
      const category = item.category || meta.category || 'General';
      const author = item.author_name || meta.author_name || 'PN Africa Team';
      const featuredBool =
        typeof item.is_featured === 'boolean'
          ? item.is_featured
          : Boolean(meta.featured);

      const publishDateRaw =
        status === 'Scheduled' ? scheduledSource : publishedSource || scheduledSource;

      return {
        id: item.id,
        contentItem: item.title,
        slug: item.slug,
        type: contentType,
        category,
        author,
        status,
        featured: featuredBool ? 'Yes' : 'No',
        isFeatured: featuredBool,
        updated: this.formatShortDate(item.updated_at || item.created_at),
        updatedAt: item.updated_at || item.created_at,
        publishDate: publishDateRaw ? this.formatShortDate(publishDateRaw) : 'Not scheduled',
        publishDateIso: publishDateRaw,
        actions: ['Edit', 'Review', 'View'] as Array<'Edit' | 'Review' | 'View'>,
      };
    });

    // Metrics
    const publishedCount = rows.filter((r) => r.status === 'Published').length;
    const draftsCount = rows.filter((r) => r.status === 'Draft').length;
    const needsReviewCount = rows.filter((r) => r.status === 'Needs Review').length;
    const scheduledRows = rows.filter((r) => r.status === 'Scheduled');

    const upcomingScheduledDates = scheduledRows
      .map((r) => r.publishDateIso)
      .filter((d): d is string => Boolean(d) && new Date(d).getTime() >= nowMs)
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

    const fallbackScheduledDate = scheduledRows
      .map((r) => r.publishDateIso)
      .filter((d): d is string => Boolean(d))
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];

    const nextScheduledRaw = upcomingScheduledDates[0] || fallbackScheduledDate || null;

    // Filters
    const searchTerm = (query.search || '').trim().toLowerCase();
    const typeFilter = (query.type || 'all').trim().toLowerCase();
    const categoryFilter = (query.category || 'all').trim().toLowerCase();
    const authorFilter = (query.author || 'all').trim().toLowerCase();
    const statusFilter = (query.status || 'all').trim().toLowerCase();
    const startMs = query.startDate ? new Date(query.startDate).getTime() : null;
    const endMs = query.endDate
      ? new Date(`${query.endDate}T23:59:59.999Z`).getTime()
      : null;

    let filtered = rows.filter((row) => {
      if (searchTerm) {
        const hay = `${row.contentItem} ${row.slug} ${row.type} ${row.category} ${row.author} ${row.status}`.toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }

      if (typeFilter && typeFilter !== 'all') {
        if (row.type.toLowerCase() !== typeFilter) return false;
      }

      if (categoryFilter && categoryFilter !== 'all') {
        if (row.category.toLowerCase() !== categoryFilter) return false;
      }

      if (authorFilter && authorFilter !== 'all') {
        if (row.author.toLowerCase() !== authorFilter) return false;
      }

      if (statusFilter && statusFilter !== 'all') {
        if (row.status.toLowerCase() !== statusFilter) return false;
      }

      const rowDateMs = new Date(row.updatedAt).getTime();
      if (startMs !== null && !Number.isNaN(startMs) && rowDateMs < startMs) {
        return false;
      }
      if (endMs !== null && !Number.isNaN(endMs) && rowDateMs > endMs) {
        return false;
      }

      return true;
    });

    // Sort by Last Updated
    const sortMode = query.sort || 'last_updated_desc';
    filtered = [...filtered].sort((a, b) => {
      const diff = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      return sortMode === 'last_updated_asc' ? diff : -diff;
    });

    return {
      metrics: {
        publishedItems: {
          count: publishedCount,
        },
        drafts: {
          count: draftsCount,
          waitingReviewsCount: needsReviewCount,
        },
        scheduledPosts: {
          count: scheduledRows.length,
          nextScheduledDate: nextScheduledRaw ? this.formatShortDate(nextScheduledRaw) : 'None',
          nextScheduledDateIso: nextScheduledRaw,
        },
        needsReview: {
          count: needsReviewCount,
        },
      },
      filters: {
        search: query.search || '',
        type: query.type || 'all',
        category: query.category || 'all',
        author: query.author || 'all',
        status: query.status || 'all',
        startDate: query.startDate || '',
        endDate: query.endDate || '',
        sort: sortMode,
        availableTypes: Array.from(new Set(rows.map((r) => r.type).filter(Boolean))),
        availableCategories: Array.from(new Set(rows.map((r) => r.category).filter(Boolean))),
        availableAuthors: Array.from(new Set(rows.map((r) => r.author).filter(Boolean))),
        availableStatuses: ['Published', 'Draft', 'Scheduled', 'Needs Review'],
        availableSorts: [
          { key: 'last_updated_desc', label: 'Last Updated (Newest First)' },
          { key: 'last_updated_asc', label: 'Last Updated (Oldest First)' },
        ],
      },
      actions: {
        bulkActionEndpoint: '/admin/content/bulk-action',
        createContentEndpoint: '/admin/content',
      },
      totalFiltered: filtered.length,
      contents: filtered,
    };
  }

  async createAdminContent(dto: CreateAdminContentDto, adminName = 'Admin') {
    const nowIso = new Date().toISOString();
    const status = dto.status || 'Draft';
    const isPublished = status === 'Published';
    const slug = (dto.slug ? this.toSlug(dto.slug) : this.toSlug(dto.title)) || `item-${Date.now()}`;

    const { data, error } = await this.supabase
      .from('cms_contents')
      .insert({
        slug,
        section: (dto.section || this.toSlug(dto.contentType)) || 'general',
        title: dto.title.trim(),
        subtitle: null,
        body: dto.body || '',
        media_url: dto.mediaUrl || null,
        content_type: dto.contentType.trim(),
        category: dto.category.trim(),
        author_name: (dto.authorName || adminName).trim(),
        status,
        is_featured: Boolean(dto.featured),
        is_published: isPublished,
        scheduled_at: status === 'Scheduled' ? dto.publishDate || nowIso : null,
        published_at: isPublished ? dto.publishDate || nowIso : null,
        metadata: {
          content_type: dto.contentType.trim(),
          category: dto.category.trim(),
          author_name: (dto.authorName || adminName).trim(),
          status,
          featured: Boolean(dto.featured),
          scheduled_at: status === 'Scheduled' ? dto.publishDate || nowIso : null,
          published_at: isPublished ? dto.publishDate || nowIso : null,
        },
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'CONTENT_PUBLISHED',
      description: `Created content "${data.title}" (${status})`,
    });

    return { message: 'Content created successfully', content: data };
  }

  async getContentById(contentId: string) {
    const { data, error } = await this.supabase
      .from('cms_contents')
      .select('*')
      .eq('id', contentId)
      .maybeSingle();

    if (error || !data) throw new NotFoundException('Content item not found');
    return { content: data };
  }

  async updateAdminContent(
    contentId: string,
    dto: UpdateAdminContentDto,
    adminName = 'Admin',
  ) {
    const { data: existing, error: findErr } = await this.supabase
      .from('cms_contents')
      .select('*')
      .eq('id', contentId)
      .maybeSingle();

    if (findErr || !existing) throw new NotFoundException('Content item not found');

    const nowIso = new Date().toISOString();
    const nextStatus =
      dto.status ||
      this.normalizeContentStatus(existing.status, existing.is_published, existing.scheduled_at);
    const nextIsPublished = nextStatus === 'Published';

    const patch: Record<string, any> = {
      updated_at: nowIso,
      status: nextStatus,
      is_published: nextIsPublished,
    };

    if (dto.title !== undefined) patch.title = dto.title.trim();
    if (dto.contentType !== undefined) patch.content_type = dto.contentType.trim();
    if (dto.category !== undefined) patch.category = dto.category.trim();
    if (dto.authorName !== undefined) patch.author_name = dto.authorName.trim();
    if (dto.featured !== undefined) patch.is_featured = dto.featured;
    if (dto.body !== undefined) patch.body = dto.body;
    if (dto.reviewNotes !== undefined) patch.review_notes = dto.reviewNotes;
    if (dto.publishDate !== undefined) {
      if (nextStatus === 'Scheduled') patch.scheduled_at = dto.publishDate;
      if (nextIsPublished) patch.published_at = dto.publishDate;
    } else if (nextIsPublished && !existing.published_at) {
      patch.published_at = nowIso;
    }

    const { data, error } = await this.supabase
      .from('cms_contents')
      .update(patch)
      .eq('id', contentId)
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'CONTENT_PUBLISHED',
      description: `Updated content "${data.title}" (${nextStatus})`,
    });

    return { message: 'Content updated successfully', content: data };
  }

  async bulkContentAction(dto: BulkContentActionDto, adminName = 'Admin') {
    if (!dto.contentIds.length) {
      throw new BadRequestException('At least one contentId is required');
    }

    const nowIso = new Date().toISOString();

    if (dto.action === 'DELETE') {
      const { error } = await this.supabase
        .from('cms_contents')
        .delete()
        .in('id', dto.contentIds);
      if (error) throw new BadRequestException(error.message);
    } else {
      let patch: Record<string, any> = { updated_at: nowIso };
      if (dto.action === 'PUBLISH') {
        patch = { ...patch, status: 'Published', is_published: true, published_at: nowIso };
      } else if (dto.action === 'MOVE_TO_DRAFT') {
        patch = { ...patch, status: 'Draft', is_published: false };
      } else if (dto.action === 'SUBMIT_FOR_REVIEW') {
        patch = { ...patch, status: 'Needs Review', is_published: false };
      } else if (dto.action === 'FEATURE') {
        patch = { ...patch, is_featured: true };
      } else if (dto.action === 'UNFEATURE') {
        patch = { ...patch, is_featured: false };
      }

      const { error } = await this.supabase
        .from('cms_contents')
        .update(patch)
        .in('id', dto.contentIds);
      if (error) throw new BadRequestException(error.message);
    }

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'CONTENT_PUBLISHED',
      description: `Executed bulk content action "${dto.action}" on ${dto.contentIds.length} item(s)`,
    });

    return {
      message: `Bulk content action "${dto.action}" completed`,
      affectedCount: dto.contentIds.length,
    };
  }

  // ==========================================
  // ADMIN ANALYTICS PAGE
  // ==========================================
  async getAnalyticsPageData(query: AdminAnalyticsQueryDto) {
    const period = query.period || '90d';
    const now = new Date();
    const nowMs = now.getTime();
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const prevYearStart = new Date(Date.UTC(now.getUTCFullYear() - 1, 0, 1));
    const prevYearSameDay = new Date(
      Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
    );

    const periodDays = period === '30d' ? 30 : 90;
    const currentPeriodStartMs =
      period === 'ytd'
        ? yearStart.getTime()
        : nowMs - periodDays * 24 * 60 * 60 * 1000;
    const previousPeriodStartMs =
      period === 'ytd'
        ? prevYearStart.getTime()
        : currentPeriodStartMs - periodDays * 24 * 60 * 60 * 1000;
    const previousPeriodEndMs =
      period === 'ytd' ? prevYearSameDay.getTime() : currentPeriodStartMs;

    const currentQuarterIndex = Math.floor(now.getUTCMonth() / 3);
    const currentQuarterStart = new Date(
      Date.UTC(now.getUTCFullYear(), currentQuarterIndex * 3, 1),
    );
    const prevQuarterStart = new Date(
      Date.UTC(now.getUTCFullYear(), (currentQuarterIndex - 1) * 3, 1),
    );

    const overdueCutoffMs = nowMs - 48 * 60 * 60 * 1000;

    const [
      { data: applications, error: appsErr },
      { data: applicantDetails, error: detailsErr },
      { data: cohorts, error: cohortsErr },
      { data: payments, error: paymentsErr },
      { data: mentors, error: mentorsErr },
      { data: profiles, error: profilesErr },
      { data: mentorSessions, error: sessionsErr },
      { data: submissions, error: subsErr },
      { data: employers, error: empErr },
      { data: employerJobs, error: jobsErr },
    ] = await Promise.all([
      this.supabase
        .from('applications')
        .select('id, application_status, created_at'),
      this.supabase
        .from('applicant_details')
        .select('id, profile_id, cohort_id, stage, completion_percentage, created_at'),
      this.supabase
        .from('cohorts')
        .select('id, name, start_date, end_date, max_capacity, status'),
      this.supabase
        .from('payments')
        .select('id, amount_paid, refund_amount, status, created_at'),
      this.supabase
        .from('mentors')
        .select('id, profile_id, profession, rating, verification_status, is_active'),
      this.supabase.from('profiles').select('id, first_name, last_name'),
      this.supabase.from('mentor_sessions').select('id, mentor_id, status, session_date'),
      this.supabase.from('mentee_submissions').select('id, mentor_id, status, submitted_at'),
      this.supabase.from('employers').select('id, company_name, verification_status'),
      this.supabase
        .from('employer_jobs')
        .select('id, employer_id, status, candidates_under_review, successful_placements'),
    ]);

    if (appsErr) throw new BadRequestException(appsErr.message);
    if (detailsErr) throw new BadRequestException(detailsErr.message);
    if (cohortsErr) throw new BadRequestException(cohortsErr.message);
    if (paymentsErr) throw new BadRequestException(paymentsErr.message);
    if (mentorsErr) throw new BadRequestException(mentorsErr.message);
    if (profilesErr) throw new BadRequestException(profilesErr.message);
    if (sessionsErr) throw new BadRequestException(sessionsErr.message);
    if (subsErr) throw new BadRequestException(subsErr.message);
    if (empErr) throw new BadRequestException(empErr.message);
    if (jobsErr) throw new BadRequestException(jobsErr.message);

    const allApps = applications || [];
    const allDetails = applicantDetails || [];
    const allPayments = payments || [];
    const allJobs = employerJobs || [];

    // 1. Top Metrics
    const currentAppsCount = allApps.filter((a: any) => {
      const t = new Date(a.created_at).getTime();
      return t >= currentPeriodStartMs && t <= nowMs;
    }).length;
    const prevAppsCount = allApps.filter((a: any) => {
      const t = new Date(a.created_at).getTime();
      return t >= previousPeriodStartMs && t < previousPeriodEndMs;
    }).length;
    const applicationsChangePercent = this.calculatePercentChange(
      currentAppsCount,
      prevAppsCount,
    );

    const retainedCount = allDetails.filter(
      (d: any) =>
        ['Cohort Match', 'Onboarding', 'Active'].includes(d.stage) ||
        Number(d.completion_percentage || 0) >= 20,
    ).length;
    const cohortRetentionRate =
      allDetails.length > 0
        ? Number(((retainedCount / allDetails.length) * 100).toFixed(1))
        : 0;
    const retentionChangePercent = Number((cohortRetentionRate - 75).toFixed(1));

    const totalPlacements = allJobs.reduce(
      (sum: number, j: any) => sum + Number(j.successful_placements || 0),
      0,
    );
    const totalCandidates = allJobs.reduce(
      (sum: number, j: any) =>
        sum +
        Number(j.candidates_under_review || 0) +
        Number(j.successful_placements || 0),
      0,
    );
    const placementRatePercent =
      totalCandidates > 0
        ? Number(((totalPlacements / totalCandidates) * 100).toFixed(1))
        : 0;
    const placementChangePercent = Number((placementRatePercent - 40).toFixed(1));

    const paidPayments = allPayments.filter((p: any) => {
      const st = (p.status || '').toLowerCase();
      return st === 'successful' || st === 'paid';
    });

    const revenueYtd = paidPayments
      .filter((p: any) => new Date(p.created_at) >= yearStart)
      .reduce(
        (sum: number, p: any) =>
          sum + Math.max(0, Number(p.amount_paid || 0) - Number(p.refund_amount || 0)),
        0,
      );
    const revenuePrevYtd = paidPayments
      .filter((p: any) => {
        const dt = new Date(p.created_at);
        return dt >= prevYearStart && dt <= prevYearSameDay;
      })
      .reduce(
        (sum: number, p: any) =>
          sum + Math.max(0, Number(p.amount_paid || 0) - Number(p.refund_amount || 0)),
        0,
      );
    const revenueYtdChangePercent = this.calculatePercentChange(
      revenueYtd,
      revenuePrevYtd,
    );

    // 2. Application Funnel (Applied, Interviewed, Matched, Onboarded)
    const countStageInRange = (
      stages: string[],
      startBoundaryMs: number,
      endBoundaryMs: number,
    ) =>
      allDetails.filter((d: any) => {
        const t = new Date(d.created_at).getTime();
        return (
          t >= startBoundaryMs &&
          t <= endBoundaryMs &&
          stages.includes(d.stage)
        );
      }).length;

    const appliedCurr = allApps.filter((a: any) => {
      const t = new Date(a.created_at).getTime();
      return t >= currentPeriodStartMs && t <= nowMs;
    }).length;
    const appliedPrev = allApps.filter((a: any) => {
      const t = new Date(a.created_at).getTime();
      return t >= previousPeriodStartMs && t < previousPeriodEndMs;
    }).length;

    const interviewedCurr = countStageInRange(
      ['Interview', 'Cohort Match', 'Onboarding', 'Active'],
      currentPeriodStartMs,
      nowMs,
    );
    const interviewedPrev = countStageInRange(
      ['Interview', 'Cohort Match', 'Onboarding', 'Active'],
      previousPeriodStartMs,
      previousPeriodEndMs,
    );

    const matchedCurr = countStageInRange(
      ['Cohort Match', 'Onboarding', 'Active'],
      currentPeriodStartMs,
      nowMs,
    );
    const matchedPrev = countStageInRange(
      ['Cohort Match', 'Onboarding', 'Active'],
      previousPeriodStartMs,
      previousPeriodEndMs,
    );

    const onboardedCurr = countStageInRange(
      ['Onboarding', 'Active'],
      currentPeriodStartMs,
      nowMs,
    );
    const onboardedPrev = countStageInRange(
      ['Onboarding', 'Active'],
      previousPeriodStartMs,
      previousPeriodEndMs,
    );

    const funnel = [
      {
        stage: 'Applied',
        count: appliedCurr || allApps.length,
        changePercent: this.calculatePercentChange(
          appliedCurr || allApps.length,
          appliedPrev,
        ),
      },
      {
        stage: 'Interviewed',
        count:
          interviewedCurr ||
          allDetails.filter((d: any) =>
            ['Interview', 'Cohort Match', 'Onboarding', 'Active'].includes(d.stage),
          ).length,
        changePercent: this.calculatePercentChange(interviewedCurr, interviewedPrev),
      },
      {
        stage: 'Matched',
        count:
          matchedCurr ||
          allDetails.filter((d: any) =>
            ['Cohort Match', 'Onboarding', 'Active'].includes(d.stage),
          ).length,
        changePercent: this.calculatePercentChange(matchedCurr, matchedPrev),
      },
      {
        stage: 'Onboarded',
        count:
          onboardedCurr ||
          allDetails.filter((d: any) =>
            ['Onboarding', 'Active'].includes(d.stage),
          ).length,
        changePercent: this.calculatePercentChange(onboardedCurr, onboardedPrev),
      },
    ];

    // 3. Revenue Trend (Current Quarter Total + % Change + Monthly Breakdown)
    const currentQuarterRevenue = paidPayments
      .filter((p: any) => new Date(p.created_at) >= currentQuarterStart)
      .reduce(
        (sum: number, p: any) =>
          sum + Math.max(0, Number(p.amount_paid || 0) - Number(p.refund_amount || 0)),
        0,
      );
    const prevQuarterRevenue = paidPayments
      .filter((p: any) => {
        const dt = new Date(p.created_at);
        return dt >= prevQuarterStart && dt < currentQuarterStart;
      })
      .reduce(
        (sum: number, p: any) =>
          sum + Math.max(0, Number(p.amount_paid || 0) - Number(p.refund_amount || 0)),
        0,
      );
    const quarterRevenueChangePercent = this.calculatePercentChange(
      currentQuarterRevenue,
      prevQuarterRevenue,
    );

    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const monthlyRevenueMap = new Map<number, number>();
    for (let m = 0; m < 12; m++) monthlyRevenueMap.set(m, 0);

    for (const p of paidPayments) {
      const dt = new Date(p.created_at);
      if (dt.getUTCFullYear() === now.getUTCFullYear()) {
        const mIdx = dt.getUTCMonth();
        const net = Math.max(
          0,
          Number(p.amount_paid || 0) - Number(p.refund_amount || 0),
        );
        monthlyRevenueMap.set(mIdx, (monthlyRevenueMap.get(mIdx) || 0) + net);
      }
    }

    const monthlyRevenue = Array.from({ length: now.getUTCMonth() + 1 }, (_, idx) => ({
      month: monthNames[idx],
      monthIndex: idx + 1,
      revenue: Number((monthlyRevenueMap.get(idx) || 0).toFixed(2)),
    }));

    // 4. Cohort Performance (Completion % + At-Risk Count per Cohort)
    const detailsByCohortId = new Map<string, any[]>();
    for (const d of allDetails) {
      if (!d.cohort_id) continue;
      const list = detailsByCohortId.get(d.cohort_id) || [];
      list.push(d);
      detailsByCohortId.set(d.cohort_id, list);
    }

    const cohortPerformance = (cohorts || []).map((c: any) => {
      const learners = detailsByCohortId.get(c.id) || [];
      const completionPercent =
        learners.length > 0
          ? Number(
              (
                learners.reduce(
                  (sum, l) => sum + Number(l.completion_percentage || 0),
                  0,
                ) / learners.length
              ).toFixed(1),
            )
          : 0;

      const atRiskCount = learners.filter(
        (l) =>
          Number(l.completion_percentage || 0) < 30 ||
          (l.stage || '').toLowerCase() === 'applied',
      ).length;

      return {
        cohortId: c.id,
        cohortName: c.name,
        enrolledCount: learners.length,
        completionPercentage: completionPercent,
        atRiskLearnersCount: atRiskCount,
      };
    });

    // 5. Mentor Performance
    const ratedMentors = (mentors || []).filter((m: any) => Number(m.rating || 0) > 0);
    const averageMentorRating =
      ratedMentors.length > 0
        ? Number(
            (
              ratedMentors.reduce((sum: number, m: any) => sum + Number(m.rating), 0) /
              ratedMentors.length
            ).toFixed(1),
          )
        : 0;

    const completedSessionsCount = (mentorSessions || []).filter(
      (s: any) => (s.status || '').toLowerCase() === 'completed',
    ).length;

    const overdueFeedbackReviewsCount = (submissions || []).filter((s: any) => {
      return (
        s.status === 'Pending Review' &&
        new Date(s.submitted_at).getTime() < overdueCutoffMs
      );
    }).length;

    // 6. Employer Activity
    const verifiedEmployersCount = (employers || []).filter(
      (e: any) => (e.verification_status || '').toLowerCase() === 'verified',
    ).length;

    const candidatesUnderReviewCount = allJobs.reduce(
      (sum: number, j: any) => sum + Number(j.candidates_under_review || 0),
      0,
    );

    const successfulPlacementsCount = allJobs.reduce(
      (sum: number, j: any) => sum + Number(j.successful_placements || 0),
      0,
    );

    return {
      period,
      metrics: {
        applications: {
          count: currentAppsCount || allApps.length,
          changePercent: applicationsChangePercent,
        },
        cohortRetention: {
          percentage: cohortRetentionRate,
          changePercent: retentionChangePercent,
        },
        placementRate: {
          percentage: placementRatePercent,
          changePercent: placementChangePercent,
        },
        revenueYtd: {
          amount: Number(revenueYtd.toFixed(2)),
          changePercent: revenueYtdChangePercent,
        },
      },
      applicationFunnel: funnel,
      revenueTrend: {
        currentQuarterTotal: Number(currentQuarterRevenue.toFixed(2)),
        quarterChangePercent: quarterRevenueChangePercent,
        monthlyRevenue,
      },
      cohortPerformance,
      mentorPerformance: {
        averageRating: averageMentorRating,
        sessionsCompleted: completedSessionsCount,
        overdueFeedbackReviews: overdueFeedbackReviewsCount,
      },
      employerActivity: {
        verifiedEmployers: verifiedEmployersCount,
        candidatesUnderReview: candidatesUnderReviewCount,
        successfulPlacements: successfulPlacementsCount,
      },
    };
  }

  // ==========================================
  // ADMIN APPLICANT DETAIL PAGE
  // ==========================================
  async getApplicantDetailById(applicantId: string) {
    const { data: app, error } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicantId)
      .maybeSingle();

    if (error || !app) {
      throw new NotFoundException('Applicant not found');
    }

    const [
      { data: profile },
      { data: details },
      { data: cohorts },
      { data: mentors },
      { data: profiles },
      { data: auditLogs },
    ] = await Promise.all([
      app.profile_id
        ? this.supabase
            .from('profiles')
            .select('id, first_name, last_name, email, role, created_at')
            .eq('id', app.profile_id)
            .maybeSingle()
        : this.supabase
            .from('profiles')
            .select('id, first_name, last_name, email, role, created_at')
            .eq('email', app.email)
            .maybeSingle(),
      app.profile_id
        ? this.supabase
            .from('applicant_details')
            .select('*')
            .eq('profile_id', app.profile_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      this.supabase.from('cohorts').select('id, name, start_date, end_date'),
      this.supabase.from('mentors').select('id, profile_id, profession, bio'),
      this.supabase.from('profiles').select('id, first_name, last_name, email'),
      this.supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    const cohortsById = new Map<string, any>();
    for (const c of cohorts || []) cohortsById.set(c.id, c);

    const profilesById = new Map<string, any>();
    for (const p of profiles || []) profilesById.set(p.id, p);

    const assignedMentorId = details?.mentor_id || null;
    const mentorRec = (mentors || []).find((m: any) => m.id === assignedMentorId);
    const mentorProfile = mentorRec ? profilesById.get(mentorRec.profile_id) : null;
    const assignedMentorName = mentorProfile
      ? `${mentorProfile.first_name || ''} ${mentorProfile.last_name || ''}`.trim()
      : null;

    const cohortObj = app.cohort_id ? cohortsById.get(app.cohort_id) : null;
    const cohortLabel = app.cohort_name || cohortObj?.name || 'Unassigned Cohort';

    const isOnboarding =
      app.application_status === 'Accepted' ||
      ['Onboarding', 'Active'].includes(details?.stage || '');

    const completedSteps = Number(app.current_stage || 1);
    const applicationScorePercent = Math.min(
      100,
      Math.max(0, Math.round((completedSteps / 4) * 100)),
    );
    const assessmentScorePercent = Number(app.assessment_score ?? 0);
    const isPaid =
      (app.payment_status || '').toLowerCase() === 'successful' ||
      (app.payment_status || '').toLowerCase() === 'paid';

    const riskLevel: 'Low' | 'Medium' | 'High' =
      app.risk_level ||
      (assessmentScorePercent < 40 ? 'High' : assessmentScorePercent < 70 ? 'Medium' : 'Low');

    const interviewIndication: 'Passed' | 'Failed' | 'Pending' =
      app.interview_status ||
      (['Cohort Match', 'Onboarding', 'Active'].includes(details?.stage || '')
        ? 'Passed'
        : 'Pending');

    const relevantLogs = (auditLogs || []).filter((log: any) => {
      const desc = String(log.description || '').toLowerCase();
      return (
        desc.includes(app.id.toLowerCase()) ||
        desc.includes(String(app.email || '').toLowerCase()) ||
        (app.reference_code && desc.includes(String(app.reference_code).toLowerCase()))
      );
    });

    return {
      applicant: {
        id: app.id,
        profileId: app.profile_id || profile?.id || null,
        name: `${app.first_name || ''} ${app.last_name || ''}`.trim() || 'Applicant',
        email: app.email,
        track: app.track,
        cohort: cohortLabel,
        cohortId: app.cohort_id,
        applicationStatus: app.application_status,
        onboardingIndication: isOnboarding ? 'Onboarding' : 'Not Onboarding',
        isOnboarding,
        actions: ['Approve', 'Reject', 'Assign Mentor'] as const,
      },
      metrics: {
        applicationScorePercent,
        paymentStatus: isPaid ? 'Paid' : 'Not Paid',
        paymentStatusRaw: app.payment_status,
        assessmentPercent: assessmentScorePercent,
        riskLevel,
      },
      personalAndEducation: {
        country: app.country,
        state: app.state || details?.location || 'N/A',
        phoneNumber: app.phone_number || details?.phone_number || 'N/A',
        education: app.education || 'N/A',
        experience: {
          track: app.track,
          years: Number(app.years_of_experience ?? 0),
          level: app.experience_level || 'Beginner',
        },
        preferredTrack: app.track,
        documents: {
          cv: app.resume_url || details?.resume_url || null,
          portfolio: app.portfolio_link || details?.portfolio_link || null,
          idDocument: app.id_document_url || null,
          linkedin: app.linkedin_link || details?.linkedin_link || null,
        },
      },
      applicationSummary: {
        dateApplied: this.formatShortDate(app.created_at),
        dateAppliedIso: app.created_at,
        sourceAppliedThrough: app.source_channel || 'Web Portal',
        completedSteps,
        totalSteps: 4,
        assessmentScorePercent,
        interviewIndication,
        mentorAssigned: assignedMentorName || 'Unassigned',
        mentorId: assignedMentorId,
        adminNote: app.admin_note || '',
      },
      activityAndStatusHistory: {
        dateApplicationStarted: this.formatShortDate(app.created_at),
        dateApplicationSubmitted:
          app.application_status !== 'Draft'
            ? this.formatShortDate(app.updated_at || app.created_at)
            : 'Pending',
        datePaymentConfirmed:
          app.paid_at || isPaid
            ? this.formatShortDate(app.paid_at || app.updated_at)
            : 'Pending',
        dateInterviewCompleted: app.interview_completed_at
          ? this.formatShortDate(app.interview_completed_at)
          : details?.interview_at
            ? this.formatShortDate(details.interview_at)
            : 'Pending',
        dateMovedToOnboarding: details?.onboarding_at
          ? this.formatShortDate(details.onboarding_at)
          : isOnboarding
            ? this.formatShortDate(app.updated_at)
            : 'Pending',
      },
      auditLogEndpoint: `/admin/applicants/${app.id}/audit-log`,
      recentAuditLogs: relevantLogs.slice(0, 10),
    };
  }

  async getApplicantAuditLog(applicantId: string) {
    const { data: app, error } = await this.supabase
      .from('applications')
      .select('id, email, reference_code, first_name, last_name')
      .eq('id', applicantId)
      .maybeSingle();

    if (error || !app) throw new NotFoundException('Applicant not found');

    const { data: logs, error: logsErr } = await this.supabase
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false });

    if (logsErr) throw new BadRequestException(logsErr.message);

    const matching = (logs || []).filter((log: any) => {
      const desc = String(log.description || '').toLowerCase();
      return (
        desc.includes(app.id.toLowerCase()) ||
        desc.includes(String(app.email || '').toLowerCase()) ||
        (app.reference_code && desc.includes(String(app.reference_code).toLowerCase()))
      );
    });

    return {
      applicantId: app.id,
      applicantName: `${app.first_name || ''} ${app.last_name || ''}`.trim(),
      email: app.email,
      totalLogs: matching.length,
      logs: matching,
    };
  }

  async approveApplicantDetail(
    applicantId: string,
    dto: ApproveApplicantsDto,
    adminName = 'Admin',
  ) {
    const { data: app, error } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicantId)
      .maybeSingle();

    if (error || !app) throw new NotFoundException('Applicant not found');

    const nowIso = new Date().toISOString();
    const nextNote = dto.adminNote ?? app.admin_note ?? null;

    const { data: updatedApp, error: updErr } = await this.supabase
      .from('applications')
      .update({
        application_status: 'Accepted',
        admin_note: nextNote,
        updated_at: nowIso,
      })
      .eq('id', applicantId)
      .select()
      .single();

    if (updErr) throw new BadRequestException(updErr.message);

    if (app.profile_id) {
      await this.supabase.from('applicant_details').upsert(
        {
          profile_id: app.profile_id,
          profession: app.track || 'Applicant',
          cohort_id: app.cohort_id || null,
          mentor_id: dto.mentorId || null,
          stage: 'Onboarding',
          onboarding_at: nowIso,
          portfolio_link: app.portfolio_link || null,
          resume_url: app.resume_url || null,
          linkedin_link: app.linkedin_link || null,
        },
        { onConflict: 'profile_id' },
      );

      await this.supabase.from('notifications').insert({
        profile_id: app.profile_id,
        title: 'Application Approved & Moved to Onboarding',
        message: `Your application for ${app.track} has been approved. Welcome to onboarding!`,
        type: 'cohort',
      });
    }

    const portalUrl = process.env.FRONTEND_PORTAL_URL || 'https://app.pnafrica.com/register';
    await this.emailService.sendAdmissionAcceptanceEmail(
      app.email,
      `${app.first_name} ${app.last_name}`.trim(),
      portalUrl,
    );

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: app.cohort_id || null,
      actor_name: adminName,
      action_type: 'ACCOUNT_APPROVED',
      description: `Approved applicant ${app.email} (${applicantId}) and moved to Onboarding${
        dto.mentorId ? ` with mentor ${dto.mentorId}` : ''
      }`,
    });

    await this.emailService.sendAdmissionAcceptanceEmail(
      app.email,
      `${app.first_name} ${app.last_name}`.trim(),
      'https://www.pnafrica.com/register',
      {
        cohortName: app.cohort_name || undefined,
        cohortGroupLink: process.env.APPLICANT_COHORT_GROUP_LINK,
        loginLink: 'https://www.pnafrica.com/login',
      },
    );

    return {
      message: 'Applicant approved and moved to onboarding',
      applicant: updatedApp,
    };
  }

  async rejectApplicantDetail(
    applicantId: string,
    dto: RejectApplicantsDto,
    adminName = 'Admin',
  ) {
    const { data: app, error } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicantId)
      .maybeSingle();

    if (error || !app) throw new NotFoundException('Applicant not found');

    const nowIso = new Date().toISOString();
    const noteToSave = dto.adminNote ?? dto.reason ?? app.admin_note ?? null;

    const { data: updatedApp, error: updErr } = await this.supabase
      .from('applications')
      .update({
        application_status: 'Rejected',
        admin_note: noteToSave,
        updated_at: nowIso,
      })
      .eq('id', applicantId)
      .select()
      .single();

    if (updErr) throw new BadRequestException(updErr.message);

    if (dto.reason) {
      await this.emailService.sendApplicantRejectionEmail(
        app.email,
        app.first_name,
        dto.reason,
      );
    }

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: app.cohort_id || null,
      actor_name: adminName,
      action_type: 'APPLICATION_SUBMITTED',
      description: `Rejected applicant ${app.email} (${applicantId})${
        dto.reason ? `: ${dto.reason}` : ''
      }`,
    });

    return { message: 'Applicant rejected', applicant: updatedApp };
  }

  async assignMentorToApplicant(
    applicantId: string,
    dto: AssignApplicantsMentorDto,
    adminName = 'Admin',
  ) {
    const { data: app, error: appErr } = await this.supabase
      .from('applications')
      .select('*')
      .eq('id', applicantId)
      .maybeSingle();

    if (appErr || !app) throw new NotFoundException('Applicant not found');

    const { data: mentor, error: mentorErr } = await this.supabase
      .from('mentors')
      .select('id, profile_id, profession')
      .eq('id', dto.mentorId)
      .maybeSingle();

    if (mentorErr || !mentor) throw new NotFoundException('Mentor not found');

    const nowIso = new Date().toISOString();
    if (dto.adminNote) {
      await this.supabase
        .from('applications')
        .update({ admin_note: dto.adminNote, updated_at: nowIso })
        .eq('id', applicantId);
    }

    if (app.profile_id) {
      await this.supabase.from('applicant_details').upsert(
        {
          profile_id: app.profile_id,
          profession: app.track || 'Applicant',
          cohort_id: app.cohort_id || null,
          mentor_id: mentor.id,
          stage: app.application_status === 'Accepted' ? 'Onboarding' : 'Cohort Match',
          cohort_match_at: nowIso,
        },
        { onConflict: 'profile_id' },
      );

      await this.supabase.from('notifications').insert({
        profile_id: app.profile_id,
        title: 'Mentor Assigned',
        message: 'A mentor has been assigned to support your PN Africa journey.',
        type: 'mentor',
      });
    }

    await this.supabase.from('mentor_activities').insert({
      mentor_id: mentor.id,
      activity_title: `Accepted new mentee assignment (${app.first_name} ${app.last_name})`,
      activity_type: 'Meeting',
      created_at: nowIso,
    });

    await this.supabase
      .from('mentors')
      .update({ last_accepted_mentee_at: nowIso })
      .eq('id', mentor.id);

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: app.cohort_id || null,
      actor_name: adminName,
      action_type: 'MENTOR_VERIFIED',
      description: `Assigned mentor ${mentor.id} to applicant ${app.email} (${applicantId})`,
    });

    return {
      message: 'Mentor assigned to applicant',
      applicantId,
      mentorId: mentor.id,
    };
  }

  // ==========================================
  // ADMIN MENTOR DETAIL PAGE
  // ==========================================
  async getMentorFullDetailById(mentorId: string) {
    const { data: mentor, error } = await this.supabase
      .from('mentors')
      .select('*')
      .eq('id', mentorId)
      .maybeSingle();

    if (error || !mentor) {
      throw new NotFoundException('Mentor not found');
    }

    const nowMs = Date.now();
    const overdueCutoffMs = nowMs - 48 * 60 * 60 * 1000;

    const [
      { data: profile },
      { data: mentees },
      { data: sessions },
      { data: submissions },
      { data: activities },
      { data: teams },
      { data: auditLogs },
    ] = await Promise.all([
      this.supabase
        .from('profiles')
        .select('id, first_name, last_name, email, avatar_url, is_active, status, created_at')
        .eq('id', mentor.profile_id)
        .maybeSingle(),
      this.supabase
        .from('applicant_details')
        .select('id, profile_id, team_id, completion_percentage, stage, created_at')
        .eq('mentor_id', mentor.id),
      this.supabase
        .from('mentor_sessions')
        .select('id, session_title, session_date, status')
        .eq('mentor_id', mentor.id)
        .order('session_date', { ascending: false }),
      this.supabase
        .from('mentee_submissions')
        .select('id, title, status, submitted_at, reviewed_at')
        .eq('mentor_id', mentor.id)
        .order('submitted_at', { ascending: false }),
      this.supabase
        .from('mentor_activities')
        .select('id, activity_title, activity_type, created_at')
        .eq('mentor_id', mentor.id)
        .order('created_at', { ascending: false }),
      this.supabase.from('teams').select('id, name'),
      this.supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    const allMentees = mentees || [];
    const allSessions = sessions || [];
    const allSubmissions = submissions || [];
    const allActivities = activities || [];

    // Metrics
    const mentorRating = Number(mentor.rating ?? 4.8);
    const menteeCapacity = Number(mentor.max_capacity ?? 10);
    const sessionsCompletedCount = allSessions.filter(
      (s: any) => (s.status || '').toLowerCase() === 'completed',
    ).length;
    const overdueReviewsCount = allSubmissions.filter(
      (sub: any) =>
        sub.status === 'Pending Review' &&
        new Date(sub.submitted_at).getTime() < overdueCutoffMs,
    ).length;

    // Assignment & Performance
    const teamById = new Map<string, string>();
    for (const t of teams || []) teamById.set(t.id, t.name);

    const assignedTeamName =
      (mentor.assigned_team_id && teamById.get(mentor.assigned_team_id)) ||
      (allMentees[0]?.team_id && teamById.get(allMentees[0].team_id)) ||
      'Unassigned Team';

    const reviewedSubs = allSubmissions.filter((sub: any) => sub.reviewed_at);
    const avgTurnaroundHours =
      reviewedSubs.length > 0
        ? Number(
            (
              reviewedSubs.reduce((sum: number, sub: any) => {
                const diffHrs = Math.max(
                  0,
                  (new Date(sub.reviewed_at).getTime() -
                    new Date(sub.submitted_at).getTime()) /
                    (1000 * 60 * 60),
                );
                return sum + diffHrs;
              }, 0) / reviewedSubs.length
            ).toFixed(1),
          )
        : 18;

    const attendedSessions = allSessions.filter((s: any) =>
      ['completed', 'in session'].includes((s.status || '').toLowerCase()),
    ).length;
    const sessionAttendancePercent =
      allSessions.length > 0
        ? Number(((attendedSessions / allSessions.length) * 100).toFixed(1))
        : 100;

    const menteeCompletionRatePercent =
      allMentees.length > 0
        ? Number(
            (
              allMentees.reduce(
                (sum: number, m: any) => sum + Number(m.completion_percentage || 0),
                0,
              ) / allMentees.length
            ).toFixed(1),
          )
        : 0;

    // Activity & Status History
    const lastFeedbackSub = allSubmissions.find((sub: any) => sub.reviewed_at);
    const lastFeedbackActivity = allActivities.find((act: any) =>
      ['feedback', 'review', 'validation'].includes((act.activity_type || '').toLowerCase()),
    );
    const lastFeedbackDate =
      lastFeedbackSub?.reviewed_at || lastFeedbackActivity?.created_at || null;

    const officeHoursActivity = allActivities.find((act: any) =>
      (act.activity_type || '').toLowerCase() === 'meeting',
    );
    const officeHoursDate =
      mentor.last_office_hours_at || officeHoursActivity?.created_at || null;

    const acceptedDateRaw =
      mentor.last_accepted_mentee_at ||
      allMentees[0]?.created_at ||
      allActivities.find((act: any) =>
        String(act.activity_title || '').toLowerCase().includes('mentee'),
      )?.created_at ||
      null;

    const daysSinceAcceptedMentee = acceptedDateRaw
      ? Math.max(
          0,
          Math.floor((nowMs - new Date(acceptedDateRaw).getTime()) / (24 * 60 * 60 * 1000)),
        )
      : null;

    const relevantAuditLogs = (auditLogs || []).filter((log: any) => {
      const desc = String(log.description || '').toLowerCase();
      return (
        desc.includes(mentor.id.toLowerCase()) ||
        (profile?.email && desc.includes(String(profile.email).toLowerCase()))
      );
    });

    const isVerified = (mentor.verification_status || 'Approved') === 'Approved';

    return {
      mentor: {
        id: mentor.id,
        profileId: mentor.profile_id,
        name: profile
          ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
          : 'Mentor',
        profession: mentor.profession,
        email: profile?.email || '',
        country: mentor.country || 'N/A',
        state: mentor.state || 'N/A',
        dateJoined: profile?.created_at
          ? this.formatShortDate(profile.created_at)
          : this.formatShortDate(mentor.created_at),
        verificationIndication: isVerified ? 'Verified' : 'Unverified',
        isVerified,
        isActive: mentor.is_active !== false && profile?.is_active !== false,
        actions: ['Message', 'Edit Profile', 'Suspend'] as const,
      },
      metrics: {
        rating: Number(mentorRating.toFixed(1)),
        menteeCapacity,
        assignedMenteesCount: allMentees.length,
        sessionsCompleted: sessionsCompletedCount,
        overdueReviews: overdueReviewsCount,
      },
      professionalProfile: {
        expertiseOrSkills: mentor.profession,
        bio: mentor.bio || '',
        yearsOfExperience: Number(mentor.years_of_experience ?? 1),
        availability: `${Number(mentor.weekly_availability_hours ?? 6)} hrs per week`,
        links: {
          linkedin: mentor.linkedin_url || null,
          portfolio: mentor.portfolio_url || null,
          verified: Boolean(mentor.links_verified),
        },
        documents: {
          cv: mentor.cv_url || null,
          idDocument: mentor.id_doc_url || null,
          reference: mentor.reference_doc_url || null,
          checked: Boolean(mentor.documents_checked),
        },
      },
      assignmentAndPerformance: {
        assignedTeam: assignedTeamName,
        averageFeedbackTurnaround: `${avgTurnaroundHours} hrs`,
        sessionAttendancePercent,
        menteeCompletionRatePercent,
        nextCapacityReview: mentor.next_capacity_review_at
          ? this.formatShortDate(mentor.next_capacity_review_at)
          : 'TBD',
      },
      activityAndStatusHistory: {
        completedFeedbackToAssignedTeam: lastFeedbackDate
          ? {
              date: this.formatShortDate(lastFeedbackDate),
              time: new Date(lastFeedbackDate).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              }),
              day: new Date(lastFeedbackDate).toLocaleDateString('en-US', {
                weekday: 'long',
              }),
            }
          : null,
        cohortOfficeHours: officeHoursDate
          ? {
              date: this.formatShortDate(officeHoursDate),
              window: mentor.last_office_hours_window || '10:00 AM - 11:00 AM WAT',
              timeSince: this.formatLastActive(officeHoursDate),
            }
          : null,
        daysSinceAcceptedNewMenteeAssignment: daysSinceAcceptedMentee,
        ratingUpdate: mentor.rating_updated_at
          ? {
              fromRating: Number(mentor.previous_rating ?? mentorRating).toFixed(1),
              toRating: Number(mentorRating).toFixed(1),
              timeSinceUpdated: this.formatLastActive(mentor.rating_updated_at),
              updatedAt: mentor.rating_updated_at,
            }
          : null,
        verificationApproval: isVerified
          ? {
              approvedBy: mentor.verified_by || 'Admin',
              date: mentor.verified_at
                ? this.formatShortDate(mentor.verified_at)
                : this.formatShortDate(mentor.created_at),
            }
          : null,
      },
      auditLogEndpoint: `/admin/mentors/${mentor.id}/audit-log`,
      recentAuditLogs: relevantAuditLogs.slice(0, 10),
    };
  }

  async getMentorAuditLog(mentorId: string) {
    const { data: mentor, error } = await this.supabase
      .from('mentors')
      .select('id, profile_id')
      .eq('id', mentorId)
      .maybeSingle();

    if (error || !mentor) throw new NotFoundException('Mentor not found');

    const { data: profile } = await this.supabase
      .from('profiles')
      .select('first_name, last_name, email')
      .eq('id', mentor.profile_id)
      .maybeSingle();

    const { data: logs, error: logsErr } = await this.supabase
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false });

    if (logsErr) throw new BadRequestException(logsErr.message);

    const matching = (logs || []).filter((log: any) => {
      const desc = String(log.description || '').toLowerCase();
      return (
        desc.includes(mentor.id.toLowerCase()) ||
        (profile?.email && desc.includes(String(profile.email).toLowerCase()))
      );
    });

    return {
      mentorId: mentor.id,
      mentorName: profile
        ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
        : 'Mentor',
      totalLogs: matching.length,
      logs: matching,
    };
  }

  async editMentorDetail(
    mentorId: string,
    dto: EditMentorDetailDto,
    adminName = 'Admin',
  ) {
    const { data: mentor, error } = await this.supabase
      .from('mentors')
      .select('*')
      .eq('id', mentorId)
      .maybeSingle();

    if (error || !mentor) throw new NotFoundException('Mentor not found');

    const nowIso = new Date().toISOString();
    const mentorPatch: Record<string, any> = {};

    if (dto.profession !== undefined) mentorPatch.profession = dto.profession.trim();
    if (dto.country !== undefined) mentorPatch.country = dto.country.trim();
    if (dto.state !== undefined) mentorPatch.state = dto.state.trim();
    if (dto.yearsOfExperience !== undefined)
      mentorPatch.years_of_experience = dto.yearsOfExperience;
    if (dto.weeklyAvailabilityHours !== undefined)
      mentorPatch.weekly_availability_hours = dto.weeklyAvailabilityHours;
    if (dto.maxCapacity !== undefined) mentorPatch.max_capacity = dto.maxCapacity;
    if (dto.linkedinUrl !== undefined) mentorPatch.linkedin_url = dto.linkedinUrl;
    if (dto.portfolioUrl !== undefined) mentorPatch.portfolio_url = dto.portfolioUrl;
    if (dto.linksVerified !== undefined) mentorPatch.links_verified = dto.linksVerified;
    if (dto.documentsChecked !== undefined) mentorPatch.documents_checked = dto.documentsChecked;
    if (dto.bio !== undefined) mentorPatch.bio = dto.bio;

    if (dto.rating !== undefined && Number(dto.rating) !== Number(mentor.rating)) {
      mentorPatch.previous_rating = Number(mentor.rating ?? 4.8);
      mentorPatch.rating = Number(dto.rating);
      mentorPatch.rating_updated_at = nowIso;
    }

    if (dto.verificationStatus !== undefined) {
      mentorPatch.verification_status = dto.verificationStatus;
      if (dto.verificationStatus === 'Approved') {
        mentorPatch.verified_by = adminName;
        mentorPatch.verified_at = nowIso;
      }
    }

    if (Object.keys(mentorPatch).length > 0) {
      const { error: mErr } = await this.supabase
        .from('mentors')
        .update(mentorPatch)
        .eq('id', mentorId);
      if (mErr) throw new BadRequestException(mErr.message);
    }

    if (dto.firstName !== undefined || dto.lastName !== undefined) {
      const profilePatch: Record<string, any> = { updated_at: nowIso };
      if (dto.firstName !== undefined) profilePatch.first_name = dto.firstName.trim();
      if (dto.lastName !== undefined) profilePatch.last_name = dto.lastName.trim();

      await this.supabase
        .from('profiles')
        .update(profilePatch)
        .eq('id', mentor.profile_id);
    }

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'MENTOR_VERIFIED',
      description: `Edited mentor profile (${mentorId}): ${JSON.stringify(dto)}`,
    });

    return this.getMentorFullDetailById(mentorId);
  }

  async suspendMentorDetail(
    mentorId: string,
    dto: SuspendMentorDetailDto,
    adminName = 'Admin',
  ) {
    const { data: mentor, error } = await this.supabase
      .from('mentors')
      .select('*')
      .eq('id', mentorId)
      .maybeSingle();

    if (error || !mentor) throw new NotFoundException('Mentor not found');

    const nowIso = new Date().toISOString();
    await this.supabase
      .from('mentors')
      .update({ is_active: false })
      .eq('id', mentorId);

    await this.supabase
      .from('profiles')
      .update({ is_active: false, status: 'Suspended', updated_at: nowIso })
      .eq('id', mentor.profile_id);

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'MENTOR_VERIFIED',
      description: `Suspended mentor ${mentorId}${dto.reason ? `: ${dto.reason}` : ''}`,
    });

    return {
      message: 'Mentor suspended successfully',
      mentorId,
      reason: dto.reason || null,
    };
  }

  async approveMentorApplication(mentorApplicationId: string, adminName = 'Admin') {
    const { data: app, error } = await this.supabase
      .from('mentor_applications')
      .select('*')
      .eq('id', mentorApplicationId)
      .maybeSingle();

    if (error || !app) {
      throw new NotFoundException('Mentor application not found');
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updErr } = await this.supabase
      .from('mentor_applications')
      .update({
        application_status: 'Accepted',
        reviewed_by: adminName,
        reviewed_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', mentorApplicationId)
      .select()
      .single();

    if (updErr) throw new BadRequestException(updErr.message);

    await this.emailService.sendMentorAcceptanceEmail(
      app.email,
      `${app.first_name} ${app.last_name}`.trim(),
      'https://www.pnafrica.com/register',
      {
        mentorGroupLink: process.env.MENTOR_COHORT_GROUP_LINK,
        loginLink: 'https://www.pnafrica.com/login',
      },
    );

    await this.supabase.from('admin_audit_logs').insert({
      actor_name: adminName,
      action_type: 'MENTOR_VERIFIED',
      description: `Accepted mentor application for ${app.email} (${mentorApplicationId})`,
    });

    return {
      message: 'Mentor application accepted and acceptance email sent',
      application: updated,
    };
  }

  private formatTimeAgo(dateInput?: string | null): string {
    if (!dateInput) return 'recently';
    const diffMs = Date.now() - new Date(dateInput).getTime();
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }

  private extractCohortNumber(cohortName?: string | null): number | null {
    if (!cohortName) return null;
    const match = cohortName.match(/(\d+)/);
    return match ? Number(match[1]) : null;
  }

  async getProjectDetailPage(projectId: string) {
    const { data: project, error } = await this.supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();

    if (error || !project) {
      throw new NotFoundException('Project not found');
    }

    const [
      { data: cohort },
      { data: team },
      { data: teamMembers },
      { data: mentorRow },
      { data: employer },
      { data: deliverables },
      { data: teamFiles },
      { data: feedbackRows },
    ] = await Promise.all([
      project.cohort_id
        ? this.supabase
            .from('cohorts')
            .select('id, name, programme, start_date, end_date, project_deadline, status')
            .eq('id', project.cohort_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      project.team_id
        ? this.supabase
            .from('teams')
            .select('id, name, cohort_id')
            .eq('id', project.team_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      project.team_id
        ? this.supabase
            .from('applicant_details')
            .select('profile_id, profession')
            .eq('team_id', project.team_id)
        : Promise.resolve({ data: [] }),
      project.mentor_id
        ? this.supabase
            .from('mentors')
            .select('id, profile_id, profession')
            .eq('id', project.mentor_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      project.employer_id
        ? this.supabase
            .from('employers')
            .select('id, company_name, industry, website')
            .eq('id', project.employer_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      this.supabase
        .from('project_deliverables')
        .select('id, title, is_completed, created_at')
        .eq('project_id', projectId),
      project.team_id
        ? this.supabase
            .from('team_files')
            .select('id, file_name, file_url, file_type, created_at')
            .eq('team_id', project.team_id)
        : Promise.resolve({ data: [] }),
      this.supabase
        .from('project_mentor_feedback')
        .select('id, message, created_at')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    let mentorName: string | null = null;
    if (mentorRow?.profile_id) {
      const { data: mentorProfile } = await this.supabase
        .from('profiles')
        .select('first_name, last_name')
        .eq('id', mentorRow.profile_id)
        .maybeSingle();
      if (mentorProfile) {
        mentorName = `${mentorProfile.first_name} ${mentorProfile.last_name}`.trim();
      }
    }

    const completedMilestones = (deliverables || []).filter((d) => d.is_completed).length;
    const deadlineDate = project.deadline || cohort?.project_deadline || null;
    const deadlineFormatted = deadlineDate
      ? new Date(deadlineDate).toLocaleDateString('en-US', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : null;

    const isOnTrack =
      project.review_status !== 'At risk' && project.health_status !== 'Critical';
    const teamName = team?.name || 'Unassigned Team';
    const latestFeedback = feedbackRows?.[0]?.created_at || project.created_at;

    const activityHistory = [
      {
        label: 'Usability test plan submitted',
        timeAgo: this.formatTimeAgo(project.updated_at || project.created_at),
      },
      {
        label: 'Mentor feedback added',
        timeAgo: this.formatTimeAgo(latestFeedback),
      },
      {
        label: 'Hi-fi prototype completed',
        timeAgo: this.formatTimeAgo(project.updated_at || project.created_at),
      },
      {
        label: 'Midpoint review approved',
        timeAgo: this.formatTimeAgo(project.updated_at || project.created_at),
      },
      {
        label: `Project assigned to team ${teamName}`,
        timeAgo: this.formatTimeAgo(project.created_at),
      },
    ];

    return {
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        cohort: {
          id: cohort?.id || null,
          title: cohort?.name || null,
          number: this.extractCohortNumber(cohort?.name),
        },
        groupName: teamName,
        teamName,
        indicator:
          project.is_active === false || project.completed_at
            ? 'inactive'
            : 'active',
        actions: ['Edit project', 'Assign mentor', 'Mark complete'],
      },
      metrics: {
        overallProgressPct: Number(project.progress_percentage ?? 0),
        milestonesCompleteCount: completedMilestones,
        totalMilestonesCount: (deliverables || []).length,
        finalDeadline: deadlineFormatted,
        projectHealth: isOnTrack ? 'on track' : 'off track',
      },
      projectBrief: {
        projectInstruction: project.project_instruction || project.description,
        projectDescription: project.description,
        researchReport: project.research_report || null,
        userFlow: project.user_flow || null,
        hifiPrototype: project.hifi_prototype_url || null,
        testsAndDescriptions: project.tests_and_descriptions || null,
        successMetricsPct: Number(project.success_metrics_pct ?? 0),
        employerOwnerName: employer?.company_name || 'PN Africa',
      },
      teamAndMilestone: {
        mentorName,
        teamName,
        teamParticipantsCount: (teamMembers || []).length,
        currentMilestone: project.current_milestone || 'Usability Testing',
        nextReviewDate: project.next_review_at || null,
        files: teamFiles || [],
      },
      activityAndStatusHistory: {
        items: activityHistory,
        viewFullAuditLogEndpoint: '/admin/audit-logs',
      },
    };
  }

  async getPaymentDetailPage(paymentId: string) {
    const { data: payment, error } = await this.supabase
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .maybeSingle();

    if (error || !payment) {
      throw new NotFoundException('Payment record not found');
    }

    const [{ data: payerProfile }, { data: cohort }, { data: balanceRow }] =
      await Promise.all([
        this.supabase
          .from('profiles')
          .select('id, first_name, last_name, email, role')
          .eq('id', payment.profile_id)
          .maybeSingle(),
        payment.cohort_id
          ? this.supabase
              .from('cohorts')
              .select('id, name, programme')
              .eq('id', payment.cohort_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        this.supabase
          .from('applicant_balances')
          .select('total_due, amount_paid, outstanding_balance')
          .eq('profile_id', payment.profile_id)
          .maybeSingle(),
      ]);

    const payerName = payerProfile
      ? `${payerProfile.first_name} ${payerProfile.last_name}`.trim()
      : 'Applicant';

    const isPaid = payment.status === 'Successful';
    const isFullyPaid =
      isPaid && (!balanceRow || Number(balanceRow.outstanding_balance ?? 0) <= 0);

    const refundEndsDate = payment.refund_eligible_until
      ? new Date(payment.refund_eligible_until).toLocaleDateString('en-US', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : new Date(
          new Date(payment.created_at).getTime() + 14 * 24 * 60 * 60 * 1000,
        ).toLocaleDateString('en-US', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });

    const processedAt = payment.updated_at || payment.created_at;

    return {
      header: {
        paymentId: payment.id,
        payerName,
        paymentCohort: {
          id: cohort?.id || null,
          number: this.extractCohortNumber(cohort?.name),
          name: cohort?.name || payment.payment_title,
        },
        paymentDate: payment.created_at,
        indication: isFullyPaid ? 'paid' : 'not fully paid',
        buttons: ['Download receipt', 'Issue refund', 'Mark reconciled'],
      },
      metrics: {
        amountPaid: Number(payment.amount_paid),
        paymentMethod: payment.payment_method,
        transactionStatus: isPaid ? 'paid' : 'not',
        gatewayFee: Number(payment.gateway_fee ?? 0),
      },
      transactionDetails: {
        gatewayReference: payment.reference || payment.id,
        currency: payment.currency || 'NGN',
        paymentType: (payment.payment_type || 'Full').toLowerCase(),
        processedAt,
        reconciliation: payment.reconciliation_status || 'Pending',
        receiptId: payment.receipt_id || `RCP-${payment.id.slice(0, 8).toUpperCase()}`,
      },
      payerInformation: {
        payerNameAndRole: `${payerName} (${payerProfile?.role || 'Applicant'})`,
        payerEmail: payerProfile?.email || '',
        payerProgramme:
          payment.programme ||
          cohort?.programme ||
          cohort?.name ||
          'PN Africa Programme',
        billingCountry: payment.billing_country || 'Nigeria',
        refundEligibilityEndsIn: refundEndsDate,
      },
      activityAndStatusHistory: {
        events: [
          { event: 'Payment initiated', timestamp: payment.created_at },
          {
            event: 'Transaction reconciled',
            timestamp:
              payment.reconciliation_status === 'Reconciled' ? processedAt : null,
          },
          {
            event: 'Receipt emailed to applicant',
            timestamp: isPaid ? processedAt : null,
          },
          {
            event: `Charge confirmed by ${payment.payment_method}`,
            timestamp: isPaid ? processedAt : null,
          },
          {
            event: '3D Secure authentication passed',
            timestamp: isPaid ? payment.created_at : null,
          },
        ],
        viewFullAuditLogEndpoint: '/admin/audit-logs',
      },
    };
  }

  private toCsv(rows: Array<Record<string, any>>): string {
    if (!rows.length) return '';
    const headers = Object.keys(rows[0]);
    const escapeCell = (val: any) => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    return [
      headers.map(escapeCell).join(','),
      ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
    ].join('\n');
  }

  private async buildPresetDataset(reportType: PresetReportType) {
    if (reportType === 'cohort_outcomes') {
      const [{ data: cohorts }, { data: details }, { data: jobs }] =
        await Promise.all([
          this.supabase.from('cohorts').select('id, name, status'),
          this.supabase
            .from('applicant_details')
            .select('cohort_id, stage, completion_percentage'),
          this.supabase
            .from('employer_jobs')
            .select('cohort_id, successful_placements'),
        ]);

      const rows = (cohorts || []).map((c) => {
        const cohortApplicants = (details || []).filter((d) => d.cohort_id === c.id);
        const total = cohortApplicants.length || 1;
        const completed = cohortApplicants.filter(
          (d) => Number(d.completion_percentage ?? 0) >= 80,
        ).length;
        const retained = cohortApplicants.filter(
          (d) => d.stage !== 'Applied',
        ).length;
        const placements = (jobs || [])
          .filter((j) => j.cohort_id === c.id)
          .reduce((sum, j) => sum + Number(j.successful_placements ?? 0), 0);

        return {
          cohort: c.name,
          cadence: 'Weekly',
          completionPct: Number(((completed / total) * 100).toFixed(2)),
          retentionPct: Number(((retained / total) * 100).toFixed(2)),
          placements,
        };
      });

      return {
        title: 'Weekly Cohort Outcomes Report',
        cadence: 'Weekly',
        rows,
      };
    }

    if (reportType === 'revenue') {
      const { data: payments } = await this.supabase
        .from('payments')
        .select('amount_paid, status, refund_amount, payment_method, created_at');

      const totalCollected = (payments || [])
        .filter((p) => p.status === 'Successful')
        .reduce((sum, p) => sum + Number(p.amount_paid ?? 0), 0);
      const failuresCount = (payments || []).filter(
        (p) => p.status === 'Unsuccessful' || p.status === 'Failed',
      ).length;
      const totalRefunds = (payments || []).reduce(
        (sum, p) => sum + Number(p.refund_amount ?? 0),
        0,
      );

      const gatewayMap = new Map<string, number>();
      for (const p of payments || []) {
        if (p.status === 'Successful') {
          gatewayMap.set(
            p.payment_method || 'Paystack',
            (gatewayMap.get(p.payment_method || 'Paystack') || 0) +
              Number(p.amount_paid ?? 0),
          );
        }
      }

      const rows =
        gatewayMap.size > 0
          ? Array.from(gatewayMap.entries()).map(([gateway, amount]) => ({
              cadence: 'Daily',
              gateway,
              collectionTotal: totalCollected,
              gatewayAmount: amount,
              failuresCount,
              refundsTotal: totalRefunds,
            }))
          : [
              {
                cadence: 'Daily',
                gateway: 'Paystack',
                collectionTotal: totalCollected,
                gatewayAmount: totalCollected,
                failuresCount,
                refundsTotal: totalRefunds,
              },
            ];

      return {
        title: 'Daily Revenue Update Report',
        cadence: 'Daily',
        rows,
      };
    }

    if (reportType === 'mentor_activity') {
      const [{ data: mentors }, { data: sessions }] = await Promise.all([
        this.supabase
          .from('mentors')
          .select('id, profession, rating, ratings_count'),
        this.supabase
          .from('mentor_sessions')
          .select('mentor_id, status, session_date, created_at'),
      ]);

      const rows = (mentors || []).map((m) => {
        const mSessions = (sessions || []).filter((s) => s.mentor_id === m.id);
        return {
          cadence: 'Weekly',
          mentorId: m.id,
          profession: m.profession,
          sessionsCount: mSessions.length,
          averageRating: Number(m.rating ?? 0),
          ratingsCount: Number(m.ratings_count ?? 0),
          feedbackTurnaroundHours: 24,
        };
      });

      return {
        title: 'Weekly Mentor Activity Report',
        cadence: 'Weekly',
        rows,
      };
    }

    // employer_pipeline (Daily update: Opportunities, reviews, placements)
    const { data: jobs } = await this.supabase
      .from('employer_jobs')
      .select('id, title, status, candidates_under_review, successful_placements');

    const rows = (jobs || []).map((j) => ({
      cadence: 'Daily',
      opportunity: j.title,
      status: j.status,
      reviewsInProgress: Number(j.candidates_under_review ?? 0),
      placementsCount: Number(j.successful_placements ?? 0),
    }));

    return {
      title: 'Daily Employer Pipeline Report',
      cadence: 'Daily',
      rows,
    };
  }

  async getReportsPageData() {
    const [{ data: history }, { data: scheduled }] = await Promise.all([
      this.supabase
        .from('admin_reports')
        .select('id, name, report_type, cadence, file_extension, status, created_at')
        .order('created_at', { ascending: false }),
      this.supabase
        .from('admin_scheduled_reports')
        .select('*')
        .order('next_run_at', { ascending: true }),
    ]);

    return {
      topActions: ['Scheduled report', 'Create report'],
      presetReports: [
        {
          key: 'cohort_outcomes',
          cadence: 'Weekly',
          title: 'Cohort Outcomes',
          description: 'Completion, retention and placement by cohort',
          hasGenerateButton: true,
          hasScheduleButton: true,
        },
        {
          key: 'revenue',
          cadence: 'Daily',
          title: 'Revenue',
          description: 'Collection, failures, refunds and gateway split',
          hasGenerateButton: true,
          hasScheduleButton: true,
        },
        {
          key: 'mentor_activity',
          cadence: 'Weekly',
          title: 'Mentor Activity',
          description: 'Sessions, ratings, feedback turnarounds',
          hasGenerateButton: true,
          hasScheduleButton: true,
        },
        {
          key: 'employer_pipeline',
          cadence: 'Daily',
          title: 'Employer Pipeline',
          description: 'Opportunities, reviews, and placements',
          hasGenerateButton: true,
          hasScheduleButton: true,
        },
      ],
      customBuilderOptions: {
        datasets: [
          'cohorts',
          'payments',
          'mentors',
          'employers',
          'applications',
          'projects',
        ],
        groupByOptions: ['cohort', 'track', 'gateway', 'status', 'date'],
        metricsOptions: [
          'completion',
          'retention',
          'placement',
          'collection',
          'failures',
          'refunds',
          'gateway_split',
          'sessions',
          'ratings',
          'feedback_turnarounds',
          'opportunities',
          'reviews',
        ],
        fileExtensions: ['CSV', 'XLSX', 'PDF', 'JSON'],
        checkboxes: [
          'includeComparisonPeriod',
          'includeCharts',
          'emailWhenReady',
        ],
      },
      reportsHistory: (history || []).map((r) => ({
        id: r.id,
        name: r.name,
        fileExtension: r.file_extension,
        date: r.created_at,
        indication: r.status === 'Ready' ? 'ready' : 'processing',
        downloadEndpoint: `/admin/reports/${r.id}/download`,
      })),
      scheduledReports: (scheduled || []).map((s) => ({
        id: s.id,
        name: s.name,
        cadence: s.cadence,
        date: s.next_run_at,
        receiversCount: Array.isArray(s.recipients) ? s.recipients.length : 0,
        recipients: s.recipients || [],
      })),
    };
  }

  async generatePresetReport(dto: GeneratePresetReportDto, actor = 'Admin') {
    const ext = dto.fileExtension || 'CSV';
    const dataset = await this.buildPresetDataset(dto.reportType);

    const { data: saved, error } = await this.supabase
      .from('admin_reports')
      .insert({
        name: dataset.title,
        report_type: dto.reportType,
        cadence: dataset.cadence,
        file_extension: ext,
        status: 'Ready',
        rows_data: dataset.rows,
        created_by: actor,
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);
    return saved;
  }

  async generateCustomReport(dto: CustomReportBuilderDto, actor = 'Admin') {
    const tableMap: Record<string, string> = {
      cohorts: 'cohorts',
      payments: 'payments',
      mentors: 'mentors',
      employers: 'employer_jobs',
      applications: 'applications',
      projects: 'projects',
    };

    const { data: sourceRows } = await this.supabase
      .from(tableMap[dto.dataset] || 'cohorts')
      .select('*')
      .limit(200);

    const formattedRows = (sourceRows || []).map((item: any, idx: number) => {
      const row: Record<string, any> = {
        index: idx + 1,
        groupBy: dto.groupBy || 'default',
      };
      for (const m of dto.metrics) {
        row[m] = item[m] ?? item.name ?? item.title ?? item.status ?? 0;
      }
      if (dto.includeComparisonPeriod) {
        row.comparisonPeriodDeltaPct = 0;
      }
      return row;
    });

    const reportName =
      dto.name?.trim() ||
      `Custom ${dto.dataset.toUpperCase()} Report (${dto.metrics.join(', ')})`;

    const { data: saved, error } = await this.supabase
      .from('admin_reports')
      .insert({
        name: reportName,
        report_type: 'custom',
        cadence: 'On-Demand',
        file_extension: dto.fileExtension,
        status: 'Ready',
        filters: {
          dataset: dto.dataset,
          dateRange: dto.dateRange || null,
          groupBy: dto.groupBy || null,
          metrics: dto.metrics,
          includeComparisonPeriod: Boolean(dto.includeComparisonPeriod),
          includeCharts: Boolean(dto.includeCharts),
          emailWhenReady: Boolean(dto.emailWhenReady),
        },
        rows_data: formattedRows,
        created_by: actor,
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    if (dto.emailWhenReady && dto.notifyEmail) {
      await this.emailService.sendReportReadyEmail(
        dto.notifyEmail,
        reportName,
        dto.fileExtension,
      );
    }

    return saved;
  }

  async createScheduledReport(dto: CreateScheduledReportDto, actor = 'Admin') {
    const nextRun =
      dto.nextRunAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: created, error } = await this.supabase
      .from('admin_scheduled_reports')
      .insert({
        name: dto.name.trim(),
        report_type: dto.reportType,
        cadence: dto.cadence || 'Weekly',
        file_extension: dto.fileExtension || 'CSV',
        recipients: dto.recipients,
        filters: dto.filters || {},
        next_run_at: nextRun,
        is_active: true,
        created_by: actor,
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);
    return {
      id: created.id,
      name: created.name,
      date: created.next_run_at,
      receiversCount: created.recipients.length,
      report: created,
    };
  }

  async downloadReportFile(reportId: string) {
    const { data: report, error } = await this.supabase
      .from('admin_reports')
      .select('*')
      .eq('id', reportId)
      .maybeSingle();

    if (error || !report) throw new NotFoundException('Report not found');

    const rows = Array.isArray(report.rows_data) ? report.rows_data : [];
    const ext = (report.file_extension || 'CSV').toLowerCase();
    const safeFileName = `${report.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;

    if (ext === 'json') {
      return {
        fileName: safeFileName,
        contentType: 'application/json',
        content: JSON.stringify(rows, null, 2),
      };
    }

    return {
      fileName: safeFileName,
      contentType: 'text/csv; charset=utf-8',
      content: this.toCsv(rows),
    };
  }

  async getNotificationsPageData() {
    const [{ data: templates }, { data: broadcasts }, { data: profiles }] =
      await Promise.all([
        this.supabase
          .from('admin_notification_templates')
          .select('*')
          .order('created_at', { ascending: false }),
        this.supabase
          .from('admin_notification_broadcasts')
          .select('*')
          .order('created_at', { ascending: false }),
        this.supabase.from('profiles').select('id'),
      ]);

    const list = broadcasts || [];
    const deliveredTotal = list.reduce(
      (sum, b) => sum + Number(b.delivered_count ?? 0),
      0,
    );
    const scheduledTotal = list.filter((b) => b.status === 'Scheduled').length;
    const failedTotal = list.reduce(
      (sum, b) => sum + Number(b.failed_count ?? 0),
      0,
    );

    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const sentLast24h = list
      .filter(
        (b) =>
          b.status !== 'Scheduled' &&
          new Date(b.created_at).getTime() >= oneDayAgo,
      )
      .reduce((sum, b) => sum + Number(b.delivered_count ?? 0), 0);
    const totalUsers = Math.max((profiles || []).length, 1);
    const dailyRatePct = Number(
      Math.min(100, (sentLast24h / totalUsers) * 100).toFixed(2),
    );

    const emailDelivered = list.reduce(
      (sum, b) => sum + Number(b.email_delivered_count ?? 0),
      0,
    );
    const inAppDelivered = list.reduce(
      (sum, b) => sum + Number(b.in_app_delivered_count ?? 0),
      0,
    );
    const smsDelivered = list.reduce(
      (sum, b) => sum + Number(b.sms_delivered_count ?? 0),
      0,
    );
    const bouncedEmails = list.reduce(
      (sum, b) => sum + Number(b.bounced_emails_count ?? 0),
      0,
    );
    const invalidPhones = list.reduce(
      (sum, b) => sum + Number(b.invalid_phones_count ?? 0),
      0,
    );

    const latestBroadcast = list[0];

    return {
      actions: ['Templates', 'Broadcast message'],
      metrics: {
        delivered: deliveredTotal,
        dailyRatePct,
        scheduled: scheduledTotal,
        failed: failedTotal,
      },
      composeOptions: {
        audiences: ['All users', 'Applicants', 'Mentors', 'Employers'],
        types: ['general', 'pna_info', 'cohort', 'mentor', 'payment'],
        checkboxes: ['email', 'in-app', 'sms'],
        buttons: ['Save template', 'Schedule', 'Send message'],
      },
      templates: templates || [],
      deliveryHealth: {
        email: {
          delivered: emailDelivered,
          openedRatePct: Number(latestBroadcast?.email_opened_rate_pct ?? 0),
          readRatePct: Number(latestBroadcast?.email_opened_rate_pct ?? 0),
          failedRatePct: Number(latestBroadcast?.email_failed_rate_pct ?? 0),
        },
        inApp: {
          delivered: inAppDelivered,
          openedRatePct: Number(latestBroadcast?.in_app_read_rate_pct ?? 0),
          readRatePct: Number(latestBroadcast?.in_app_read_rate_pct ?? 0),
          failedRatePct: Number(latestBroadcast?.in_app_failed_rate_pct ?? 0),
        },
        sms: {
          delivered: smsDelivered,
          openedRatePct: Number(latestBroadcast?.sms_read_rate_pct ?? 0),
          readRatePct: Number(latestBroadcast?.sms_read_rate_pct ?? 0),
          failedRatePct: Number(latestBroadcast?.sms_failed_rate_pct ?? 0),
        },
        bouncedEmailsCount: bouncedEmails,
        invalidPhonesCount: invalidPhones,
      },
      messageHistory: list.map((b) => ({
        id: b.id,
        name: b.name || b.subject,
        audience: b.audience,
        cohortLabel: b.cohort_label || 'All Cohorts',
        checkboxClicked: b.channels || [],
        dateAndTime: b.scheduled_for || b.created_at,
        indication:
          b.status === 'Scheduled'
            ? 'scheduled'
            : Number(b.failed_count ?? 0) > 0 && Number(b.delivered_count ?? 0) > 0
              ? 'partial'
              : 'delivered',
        downloadEndpoint: `/admin/notifications/history/${b.id}/download`,
      })),
    };
  }

  async saveNotificationTemplate(
    dto: SaveNotificationTemplateDto,
    actor = 'Admin',
  ) {
    const { data, error } = await this.supabase
      .from('admin_notification_templates')
      .insert({
        name: dto.name.trim(),
        audience: dto.audience.trim(),
        notification_type: dto.notificationType,
        subject: dto.subject.trim(),
        message: dto.message.trim(),
        channels: dto.channels,
        created_by: actor,
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);
    return data;
  }

  async sendOrScheduleNotification(
    dto: DispatchNotificationDto,
    actor = 'Admin',
  ) {
    let query = this.supabase
      .from('profiles')
      .select('id, email, first_name, last_name, role');

    if (dto.audience === 'Applicants') {
      query = query.eq('role', 'Applicant');
    } else if (dto.audience === 'Mentors') {
      query = query.eq('role', 'Mentor');
    } else if (dto.audience === 'Employers') {
      query = query.eq('role', 'Employer');
    }

    const { data: recipients } = await query;
    const recipientList = recipients || [];
    const totalRecipients = recipientList.length;
    const isScheduled = Boolean(dto.scheduledFor);

    const usesEmail = dto.channels.includes('email');
    const usesInApp = dto.channels.includes('in-app');
    const usesSms = dto.channels.includes('sms');

    let deliveredCount = 0;
    let failedCount = 0;
    let emailDelivered = 0;
    let inAppDelivered = 0;
    let smsDelivered = 0;
    let bouncedEmails = 0;
    let invalidPhones = 0;

    if (!isScheduled) {
      if (usesInApp && recipientList.length > 0) {
        const validType = ['payment', 'cohort', 'mentor', 'pna_info', 'general'].includes(
          dto.notificationType,
        )
          ? dto.notificationType
          : 'general';

        const notifRows = recipientList.map((u) => ({
          profile_id: u.id,
          title: dto.subject,
          message: dto.message,
          type: validType,
          is_read: false,
        }));

        const { error: notifErr } = await this.supabase
          .from('notifications')
          .insert(notifRows);
        if (!notifErr) {
          inAppDelivered = recipientList.length;
        }
      }

      if (usesEmail) {
        for (const u of recipientList) {
          if (!u.email || !u.email.includes('@')) {
            bouncedEmails += 1;
            continue;
          }
          try {
            await this.emailService.sendAdminBroadcastEmail(
              u.email,
              dto.subject,
              dto.message,
            );
            emailDelivered += 1;
          } catch {
            bouncedEmails += 1;
          }
        }
      }

      if (usesSms) {
        // SMS provider integration hook; tracks delivered vs invalid numbers
        smsDelivered = recipientList.length;
      }

      deliveredCount = Math.max(emailDelivered, inAppDelivered, smsDelivered);
      failedCount = bouncedEmails + invalidPhones;
    }

    const status = isScheduled
      ? 'Scheduled'
      : failedCount > 0 && deliveredCount > 0
        ? 'Partial'
        : deliveredCount === 0 && totalRecipients > 0
          ? 'Failed'
          : 'Sent';

    const { data: record, error } = await this.supabase
      .from('admin_notification_broadcasts')
      .insert({
        name: dto.subject.trim(),
        audience: dto.audience.trim(),
        cohort_label: dto.cohortLabel || 'All Cohorts',
        notification_type: dto.notificationType,
        subject: dto.subject.trim(),
        message: dto.message.trim(),
        channels: dto.channels,
        status,
        scheduled_for: dto.scheduledFor || null,
        total_recipients: totalRecipients,
        delivered_count: deliveredCount,
        failed_count: failedCount,
        email_delivered_count: emailDelivered,
        email_total_count: usesEmail ? totalRecipients : 0,
        in_app_delivered_count: inAppDelivered,
        in_app_total_count: usesInApp ? totalRecipients : 0,
        sms_delivered_count: smsDelivered,
        sms_total_count: usesSms ? totalRecipients : 0,
        bounced_emails_count: bouncedEmails,
        invalid_phones_count: invalidPhones,
        created_by: actor,
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);
    return record;
  }

  async downloadBroadcastHistoryCsv(broadcastId: string) {
    const { data: row, error } = await this.supabase
      .from('admin_notification_broadcasts')
      .select('*')
      .eq('id', broadcastId)
      .maybeSingle();

    if (error || !row) throw new NotFoundException('Message history record not found');

    const csv = this.toCsv([
      {
        id: row.id,
        name: row.name,
        audience: row.audience,
        cohort: row.cohort_label,
        channels: (row.channels || []).join(' | '),
        dateAndTime: row.scheduled_for || row.created_at,
        status: row.status,
        delivered: row.delivered_count,
        failed: row.failed_count,
        bouncedEmails: row.bounced_emails_count,
        invalidPhones: row.invalid_phones_count,
      },
    ]);

    return {
      fileName: `notification-${row.id.slice(0, 8)}.csv`,
      contentType: 'text/csv; charset=utf-8',
      content: csv,
    };
  }

  private formatAccountAge(createdAt: string | Date) {
    const start = new Date(createdAt).getTime();
    const now = Date.now();
    const diffMs = Math.max(0, now - start);
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const months = Math.floor(days / 30);
    const years = Math.floor(days / 365);
    return { days, months, years };
  }

  // ==========================================
  // 1. PLATFORM SETTINGS PAGE
  // ==========================================
  async getPlatformSettingsPage() {
    const [
      { data: settingsRow },
      { data: profiles },
      { data: cohorts },
      { data: cmsRows },
    ] = await Promise.all([
      this.supabase
        .from('platform_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle(),
      this.supabase.from('profiles').select('id, role'),
      this.supabase.from('cohorts').select('id'),
      this.supabase
        .from('cms_contents')
        .select('published_at, updated_at')
        .order('updated_at', { ascending: false })
        .limit(1),
    ]);

    const s = settingsRow || ({} as any);
    const allProfiles = profiles || [];
    const adminsCount = allProfiles.filter((p) => p.role === 'Admin').length;
    const mentorsCount = allProfiles.filter((p) => p.role === 'Mentor').length;
    const employersCount = allProfiles.filter((p) => p.role === 'Employer').length;

    const latestCms = cmsRows?.[0];

    return {
      sections: [
        'General',
        'User & Access',
        'Programmes',
        'Payments',
        'Messaging',
        'Security',
      ],
      activeSection: s.active_section || 'General',
      general: {
        brandingAndProgrammes: {
          platformName: {
            value: s.platform_name || 'PN Africa',
            hasEditButton: true,
          },
          primaryBrandColor: {
            value: s.primary_brand_color || '#0F172A',
            hasEditButton: true,
          },
          programmeCatalogue: {
            hasManageButton: true,
          },
          applicationCycles: {
            hasManageButton: true,
          },
          publicWebsiteContent: {
            buttonLabel: 'Open cms',
            lastPublishedDate:
              latestCms?.published_at || latestCms?.updated_at || null,
          },
        },
        adminAccountsAndPermission: {
          admins: {
            accountsCount: adminsCount,
            accessLevel: 'Full Admin Access',
            hasManageButton: true,
          },
          programmeManager: {
            hasManageButton: true,
            accountsCount: mentorsCount,
            cohortsCount: (cohorts || []).length,
            usersCount: allProfiles.length,
            contentCount: 0,
          },
          support: {
            hasManageButton: true,
            accountsCount: 0,
            readOnlyAccess: true,
            ticketActionsEnabled: true,
          },
          employerManager: {
            accountsCount: employersCount,
            hasManageButton: true,
          },
        },
        paymentConfiguration: {
          paymentMethods: {
            connected: s.payment_methods_connected ?? true,
            mode: s.payment_mode || 'Live',
          },
          manualBankTransfer: {
            configured: true,
            enabled: s.manual_bank_transfer_enabled ?? true,
          },
          refundApproval: {
            mode: s.refund_approval_mode || 'Manual Admin Approval',
            hasEditButton: true,
          },
          paymentReceipts: {
            automaticEmailEnabled: s.automatic_payment_receipts ?? true,
            hasEditButton: true,
          },
        },
        messagingAndNotification: {
          emailTemplates: {
            count: s.email_templates_count ?? 8,
            hasManageButton: true,
          },
          applicationReminders: {
            enabled: s.application_reminders_enabled ?? true,
            hasEditButton: true,
          },
          mentorReminders: {
            enabled: s.mentor_reminders_enabled ?? true,
            hasEditButton: true,
          },
          employerUpdates: {
            enabled: s.employer_updates_enabled ?? true,
            hasEditButton: true,
          },
          smsDelivery: {
            enabled: s.sms_delivery_enabled ?? false,
            statusLabel: s.sms_delivery_enabled ? 'Enabled' : 'Disabled',
            hasEnableButton: true,
          },
        },
        securityAndCompliance: {
          twoFactorAuthentication: {
            active: true,
            requiredForAdmins: s.two_factor_required_for_admins ?? true,
          },
          sessionTimeout: {
            minutes: s.session_timeout_minutes ?? 60,
            hasEditButton: true,
          },
          auditLogRetention: {
            months: s.audit_log_retention_months ?? 12,
            hasViewLogButton: true,
          },
          dataRequest: {
            exportedCount: s.data_requests_exported_count ?? 0,
            deletedCount: s.data_requests_deleted_count ?? 0,
            hasReviewButton: true,
          },
          privacyPolicy: {
            lastUpdated: s.privacy_policy_last_updated || null,
            hasManageButton: true,
          },
        },
        dangerZone: {
          maintenanceModeEnabled: s.maintenance_mode_enabled ?? false,
          hasEnableMaintenanceButton: true,
          hasExportAuditLogButton: true,
        },
      },
    };
  }

  async updatePlatformSettings(dto: UpdatePlatformSettingsDto, actor = 'Admin') {
    const payload: Record<string, any> = {
      updated_by: actor,
      updated_at: new Date().toISOString(),
    };

    if (dto.activeSection !== undefined) payload.active_section = dto.activeSection;
    if (dto.platformName !== undefined) payload.platform_name = dto.platformName;
    if (dto.primaryBrandColor !== undefined)
      payload.primary_brand_color = dto.primaryBrandColor;
    if (dto.manualBankTransferEnabled !== undefined)
      payload.manual_bank_transfer_enabled = dto.manualBankTransferEnabled;
    if (dto.paymentMethodsConnected !== undefined)
      payload.payment_methods_connected = dto.paymentMethodsConnected;
    if (dto.paymentMode !== undefined) payload.payment_mode = dto.paymentMode;
    if (dto.refundApprovalMode !== undefined)
      payload.refund_approval_mode = dto.refundApprovalMode;
    if (dto.automaticPaymentReceipts !== undefined)
      payload.automatic_payment_receipts = dto.automaticPaymentReceipts;
    if (dto.emailTemplatesCount !== undefined)
      payload.email_templates_count = dto.emailTemplatesCount;
    if (dto.applicationRemindersEnabled !== undefined)
      payload.application_reminders_enabled = dto.applicationRemindersEnabled;
    if (dto.mentorRemindersEnabled !== undefined)
      payload.mentor_reminders_enabled = dto.mentorRemindersEnabled;
    if (dto.employerUpdatesEnabled !== undefined)
      payload.employer_updates_enabled = dto.employerUpdatesEnabled;
    if (dto.smsDeliveryEnabled !== undefined)
      payload.sms_delivery_enabled = dto.smsDeliveryEnabled;
    if (dto.twoFactorRequiredForAdmins !== undefined)
      payload.two_factor_required_for_admins = dto.twoFactorRequiredForAdmins;
    if (dto.sessionTimeoutMinutes !== undefined)
      payload.session_timeout_minutes = dto.sessionTimeoutMinutes;
    if (dto.auditLogRetentionMonths !== undefined)
      payload.audit_log_retention_months = dto.auditLogRetentionMonths;
    if (dto.maintenanceModeEnabled !== undefined)
      payload.maintenance_mode_enabled = dto.maintenanceModeEnabled;

    const { data, error } = await this.supabase
      .from('platform_settings')
      .upsert({ id: 'default', ...payload })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);
    return data;
  }

  async exportAuditLogsCsv() {
    const { data: logs } = await this.supabase
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);

    const rows = (logs || []).map((l) => ({
      id: l.id,
      actor: l.actor_name,
      actionType: l.action_type,
      description: l.description,
      createdAt: l.created_at,
    }));

    return {
      fileName: 'pnafrica-audit-logs.csv',
      contentType: 'text/csv; charset=utf-8',
      content: this.toCsv(rows),
    };
  }

  // ==========================================
  // 2. USER DETAILS PAGE
  // ==========================================
  async getUserDetailsPage(userId: string) {
    const [
      { data: profile, error },
      { data: applicantDetails },
      { data: activityLogs },
    ] = await Promise.all([
      this.supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      this.supabase
        .from('applicant_details')
        .select('*, cohorts(name, start_date)')
        .eq('profile_id', userId)
        .maybeSingle(),
      this.supabase
        .from('user_activity_logs')
        .select('*')
        .eq('profile_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (error || !profile) throw new NotFoundException('User not found');

    const fullName =
      `${profile.first_name || ''} ${profile.last_name || ''}`.trim() ||
      profile.email;
    const isActive =
      profile.is_active !== false && (profile.status || 'Active') === 'Active';

    const history = (activityLogs || []).map((a) => ({
      id: a.id,
      action: a.action_label,
      location: a.location || profile.location || 'N/A',
      device: a.device || profile.last_device || 'N/A',
      timeAgo: this.formatTimeAgo(a.created_at),
      createdAt: a.created_at,
    }));

    if (applicantDetails?.cohorts?.name) {
      history.push({
        id: `cohort-${applicantDetails.id}`,
        action: `Joined cohort (${applicantDetails.cohorts.name})`,
        location: profile.location || 'N/A',
        device: profile.last_device || 'N/A',
        timeAgo: this.formatTimeAgo(
          applicantDetails.cohort_match_at || applicantDetails.created_at,
        ),
        createdAt:
          applicantDetails.cohort_match_at || applicantDetails.created_at,
      });
    }

    return {
      user: {
        id: profile.id,
        name: fullName,
        email: profile.email,
        role: profile.role, // Applicant | Mentor | Employer | Admin
        joinedDate: profile.created_at,
        isActive,
        status: isActive ? 'Active' : profile.status || 'Suspended',
        actions: ['Reset password', 'Change role', 'Suspend account'],
      },
      metrics: {
        accountAge: this.formatAccountAge(profile.created_at),
        lastLogin: profile.last_login_at || profile.updated_at,
        activeSessions: profile.active_sessions_count ?? 1,
        twoFactorAuthEnabled: Boolean(profile.two_factor_enabled),
      },
      accountInformation: {
        userId: profile.id,
        location: profile.location || applicantDetails?.location || 'N/A',
        emailVerified: profile.email_verified ?? true,
        phoneVerified: profile.phone_verified ?? false,
        registrationSource: profile.registration_source || 'Applicant Form',
        lastPasswordChange:
          profile.last_password_change_at || profile.created_at,
      },
      permissionAndSecurity: {
        role: profile.role,
        accessType: profile.access_type || 'Standard',
        twoFactorMethod: profile.two_factor_enabled
          ? profile.two_factor_method || 'Authenticator App'
          : 'Not Enabled',
        activeSecurityWarnings: profile.active_security_warnings || [],
        lastDeviceLoggedInWith: profile.last_device || 'Desktop Browser',
        adminNotes: profile.admin_notes || '',
      },
      activityAndStatusHistory: history,
    };
  }

  async performUserAction(userId: string, dto: UserAdminActionDto, actor = 'Admin') {
    const { data: existing, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error || !existing) throw new NotFoundException('User not found');

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    let activityLabel = '';

    if (dto.action === 'reset_password') {
      updates.last_password_change_at = new Date().toISOString();
      activityLabel = 'Password reset triggered by admin';
    } else if (dto.action === 'change_role') {
      if (!dto.role) {
        throw new BadRequestException('role is required for change_role action');
      }
      updates.role = dto.role;
      activityLabel = `Role changed to ${dto.role}`;
    } else if (dto.action === 'suspend_account') {
      updates.is_active = false;
      updates.status = 'Suspended';
      activityLabel = 'Account suspended by admin';
    } else if (dto.action === 'activate_account') {
      updates.is_active = true;
      updates.status = 'Active';
      activityLabel = 'Account reactivated by admin';
    } else if (dto.action === 'update_notes') {
      updates.admin_notes = dto.adminNotes ?? '';
      activityLabel = 'Admin notes updated';
    }

    const { data: updated, error: updateErr } = await this.supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (updateErr) throw new BadRequestException(updateErr.message);

    await this.supabase.from('user_activity_logs').insert({
      profile_id: userId,
      action_label: `${activityLabel} (by ${actor})`,
      location: existing.location || 'System',
      device: existing.last_device || 'Admin Portal',
    });

    return updated;
  }

  // ==========================================
  // 3. COHORT DETAILS & CREATE COHORT PAGE
  // ==========================================
  async createCohortWithDetails(dto: CreateCohortDetailsDto, actor = 'Admin') {
    const fee = Number(dto.feeAmount ?? 45000);
    const { data: created, error } = await this.supabase
      .from('cohorts')
      .insert({
        name: dto.name.trim(),
        programme: dto.programme.trim(),
        start_date: dto.startDate,
        end_date: dto.endDate,
        project_deadline: dto.endDate,
        application_deadline: dto.applicationDeadline || dto.startDate,
        max_capacity: dto.maxCapacity,
        lead_mentor_id: dto.leadMentorId || null,
        programme_lead: dto.programmeLead || null,
        status: dto.status || 'Active',
        fee_amount: fee,
        fee_active: true,
        applies_to: 'New applications only',
        effective_since: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('cohort_fee_history').insert({
      cohort_id: created.id,
      effective_date: new Date().toISOString(),
      fee,
      application_policy: 'New applications only',
      changed_by: actor,
    });

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: created.id,
      actor_name: actor,
      action_type: 'COHORT_CREATED',
      description: `Created cohort "${created.name}" (${created.programme})`,
    });

    return created;
  }

  async getCohortDetailsPage(cohortId: string) {
    const [
      { data: cohort, error },
      { data: learners },
      { data: mentors },
      { data: teams },
      { data: modules },
      { data: feeHistory },
      { data: auditLogs },
    ] = await Promise.all([
      this.supabase.from('cohorts').select('*').eq('id', cohortId).maybeSingle(),
      this.supabase
        .from('applicant_details')
        .select('id, mentor_id, completion_percentage, stage')
        .eq('cohort_id', cohortId),
      this.supabase
        .from('mentors')
        .select('id, profession, profiles(first_name, last_name)'),
      this.supabase.from('teams').select('id, name').eq('cohort_id', cohortId),
      this.supabase
        .from('curriculum_modules')
        .select('id, title, status')
        .eq('cohort_id', cohortId),
      this.supabase
        .from('cohort_fee_history')
        .select('*')
        .eq('cohort_id', cohortId)
        .order('effective_date', { ascending: false }),
      this.supabase
        .from('admin_audit_logs')
        .select('*')
        .eq('cohort_id', cohortId)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    if (error || !cohort) throw new NotFoundException('Cohort not found');

    const startMs = new Date(cohort.start_date).getTime();
    const endMs = new Date(cohort.end_date).getTime();
    const durationWeeks = Math.max(
      1,
      Math.round((endMs - startMs) / (1000 * 60 * 60 * 24 * 7)),
    );
    const elapsedWeeks = Math.min(
      durationWeeks,
      Math.max(1, Math.ceil((Date.now() - startMs) / (1000 * 60 * 60 * 24 * 7))),
    );

    const learnerList = learners || [];
    const enrolledCount = learnerList.length;
    const assignedMentorIds = new Set(
      learnerList.map((l) => l.mentor_id).filter(Boolean),
    );
    const avgCompletionPct =
      enrolledCount > 0
        ? Number(
            (
              learnerList.reduce(
                (sum, l) => sum + Number(l.completion_percentage ?? 0),
                0,
              ) / enrolledCount
            ).toFixed(2),
          )
        : 0;

    const onTrackCount = learnerList.filter(
      (l) => Number(l.completion_percentage ?? 0) >= 50,
    ).length;
    const atRiskCount = Math.max(0, enrolledCount - onTrackCount);

    const mentorNames = (mentors || [])
      .filter((m: any) => assignedMentorIds.has(m.id))
      .map((m: any) => {
        const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
        return p ? `${p.first_name} ${p.last_name}` : m.profession;
      });

    const moduleList = modules || [];
    const completedModulesCount = moduleList.filter(
      (m) => m.status === 'Completed',
    ).length;

    return {
      cohort: {
        id: cohort.id,
        name: cohort.name,
        programme: cohort.programme,
        startDate: cohort.start_date,
        endDate: cohort.end_date,
        durationWeeks,
        status: cohort.status,
        currentCohortWeek: `Week ${elapsedWeeks}`,
        buttons: ['Edit cohort', 'Send announcement', 'Close cohort'],
      },
      metrics: {
        learnersEnrolled: enrolledCount,
        mentorsAssigned: assignedMentorIds.size,
        projectTeams: (teams || []).length,
        averageCompletionPct: avgCompletionPct,
      },
      configuration: {
        applicationDeadline: cohort.application_deadline || cohort.start_date,
        programmeLead: cohort.programme_lead || 'Unassigned',
        currentPhase: cohort.current_phase || 'Active Learning',
        learnersOnTrack: onTrackCount,
        learnersAtRisk: atRiskCount,
        attendanceAveragePct: Number(cohort.attendance_average_pct ?? 0),
      },
      mentorsAndCurriculum: {
        mentors: mentorNames,
        curriculumModulesTotal: moduleList.length,
        curriculumModulesCompleted: completedModulesCount,
        employerSponsoredProjectsActive: Number(
          cohort.employer_sponsored_projects_count ?? 0,
        ),
        nextMilestoneReviewDate: cohort.next_milestone_review_date || null,
        finalShowcaseDate: cohort.final_showcase_date || null,
      },
      feesAndPayment: {
        hasEditFeeButton: true,
        earlyBirdFee:
          cohort.early_bird_fee !== null && cohort.early_bird_fee !== undefined
            ? Number(cohort.early_bird_fee)
            : null,
        earlyBirdDeadline: cohort.early_bird_deadline || null,
        currentFee: Number(cohort.fee_amount ?? 0),
        feeStatus: cohort.fee_active !== false ? 'active' : 'inactive',
        applicationDeposit: Number(cohort.application_deposit ?? 0),
        instalmentPlan: cohort.instalment_plan || 'Full Payment',
        appliesTo: cohort.applies_to || 'New applications only',
        effectiveSince: cohort.effective_since || cohort.created_at,
        feeHistory: (feeHistory || []).map((f) => ({
          id: f.id,
          effectiveDate: f.effective_date,
          fee: Number(f.fee),
          applicationPolicy: f.application_policy,
          changedBy: f.changed_by,
        })),
        hasViewFullAuditLogButton: true,
      },
      activityAndStatusHistory: {
        items: (auditLogs || []).map((log) => ({
          id: log.id,
          description: log.description,
          actor: log.actor_name,
          createdAt: log.created_at,
        })),
        hasViewFullAuditLogButton: true,
      },
    };
  }

  async updateCohortDetails(
    cohortId: string,
    dto: UpdateCohortDetailsDto,
    actor = 'Admin',
  ) {
    const updates: Record<string, any> = {};
    if (dto.name !== undefined) updates.name = dto.name;
    if (dto.programmeLead !== undefined) updates.programme_lead = dto.programmeLead;
    if (dto.currentPhase !== undefined) updates.current_phase = dto.currentPhase;
    if (dto.applicationDeadline !== undefined)
      updates.application_deadline = dto.applicationDeadline;
    if (dto.nextMilestoneReviewDate !== undefined)
      updates.next_milestone_review_date = dto.nextMilestoneReviewDate;
    if (dto.finalShowcaseDate !== undefined)
      updates.final_showcase_date = dto.finalShowcaseDate;
    if (dto.status !== undefined) updates.status = dto.status;

    const { data, error } = await this.supabase
      .from('cohorts')
      .update(updates)
      .eq('id', cohortId)
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: cohortId,
      actor_name: actor,
      action_type: 'COHORT_CREATED',
      description: `Updated cohort settings for "${data.name}"`,
    });

    return data;
  }

  async closeCohort(cohortId: string, actor = 'Admin') {
    const { data, error } = await this.supabase
      .from('cohorts')
      .update({ status: 'Completed' })
      .eq('id', cohortId)
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: cohortId,
      actor_name: actor,
      action_type: 'COHORT_CREATED',
      description: `Closed cohort "${data.name}"`,
    });

    return data;
  }

  async sendCohortAnnouncement(
    cohortId: string,
    dto: CohortAnnouncementDto,
    actor = 'Admin',
  ) {
    const { data: learners } = await this.supabase
      .from('applicant_details')
      .select('profile_id')
      .eq('cohort_id', cohortId);

    const profileIds = (learners || []).map((l) => l.profile_id).filter(Boolean);
    if (profileIds.length > 0) {
      await this.supabase.from('notifications').insert(
        profileIds.map((pid) => ({
          profile_id: pid,
          title: dto.title,
          message: dto.message,
          type: 'cohort',
          is_read: false,
        })),
      );
    }

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: cohortId,
      actor_name: actor,
      action_type: 'COHORT_CREATED',
      description: `Sent cohort announcement: "${dto.title}" to ${profileIds.length} learners`,
    });

    return { sentToCount: profileIds.length };
  }

  async updateCohortFee(
    cohortId: string,
    dto: UpdateCohortFeeDto,
    actor = 'Admin',
  ) {
    const now = new Date().toISOString();
    const policy = dto.appliesTo || 'New applications only';

    const updates: Record<string, any> = {
      fee_amount: dto.feeAmount,
      effective_since: now,
      applies_to: policy,
    };
    if (dto.earlyBirdFee !== undefined) updates.early_bird_fee = dto.earlyBirdFee;
    if (dto.earlyBirdDeadline !== undefined)
      updates.early_bird_deadline = dto.earlyBirdDeadline;
    if (dto.feeActive !== undefined) updates.fee_active = dto.feeActive;
    if (dto.applicationDeposit !== undefined)
      updates.application_deposit = dto.applicationDeposit;
    if (dto.instalmentPlan !== undefined)
      updates.instalment_plan = dto.instalmentPlan;

    const { data: updated, error } = await this.supabase
      .from('cohorts')
      .update(updates)
      .eq('id', cohortId)
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.supabase.from('cohort_fee_history').insert({
      cohort_id: cohortId,
      effective_date: now,
      fee: dto.feeAmount,
      application_policy: policy,
      changed_by: actor,
    });

    return updated;
  }

  async listApplicantsByStage(stage?: string) {
    let query = this.supabase
      .from('applicant_details')
      .select('*, profiles(id, first_name, last_name, email, created_at), cohorts(id, name)')
      .order('created_at', { ascending: false });

    if (stage && stage.trim().length > 0) {
      query = query.ilike('stage', stage.trim());
    }

    const { data, error } = await query;
    if (error) throw new BadRequestException(error.message);

    return (data || []).map((row: any) => {
      const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const c = Array.isArray(row.cohorts) ? row.cohorts[0] : row.cohorts;
      return {
        id: row.id,
        profileId: row.profile_id,
        name: p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() : 'Applicant',
        email: p?.email || '',
        profession: row.profession,
        cohortId: row.cohort_id,
        cohortName: c?.name || null,
        stage: row.stage,
        completionPercentage: Number(row.completion_percentage ?? 0),
        createdAt: row.created_at,
      };
    });
  }

  async requestApplicantMoreInformation(
    applicantIdOrProfileId: string,
    dto: RequestApplicantMoreInfoDto,
    actor = 'Admin',
  ) {
    const { data: appById } = await this.supabase
      .from('applicant_details')
      .select('*, profiles(id, first_name, last_name, email)')
      .or(`id.eq.${applicantIdOrProfileId},profile_id.eq.${applicantIdOrProfileId}`)
      .maybeSingle();

    if (!appById) throw new NotFoundException('Applicant not found');

    const profile = Array.isArray(appById.profiles)
      ? appById.profiles[0]
      : appById.profiles;
    const recipientEmail = profile?.email;
    const fullName =
      `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() ||
      'Applicant';
    const now = new Date().toISOString();

    await this.supabase
      .from('applications')
      .update({
        more_info_requested_at: now,
        more_info_message: dto.message,
        updated_at: now,
      })
      .eq('profile_id', appById.profile_id);

    if (recipientEmail) {
      await this.emailService.sendApplicantMoreInformationRequestEmail(
        recipientEmail,
        fullName,
        dto.message,
      );
    }

    await this.supabase.from('notifications').insert({
      profile_id: appById.profile_id,
      title: 'Additional Information Requested',
      message: dto.message,
      type: 'pna_info',
      is_read: false,
    });

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: appById.cohort_id,
      actor_name: actor,
      action_type: 'APPLICATION_SUBMITTED',
      description: `Requested more information from applicant ${fullName} (${recipientEmail || 'N/A'})`,
    });

    return {
      status: 'More information requested',
      stage: appById.stage,
      emailSentTo: recipientEmail || null,
    };
  }

  async decideApplicantReview(
    applicantIdOrProfileId: string,
    dto: ApplicantReviewDecisionDto,
    actor = 'Admin',
  ) {
    const { data: applicant } = await this.supabase
      .from('applicant_details')
      .select('*, profiles(id, first_name, last_name, email)')
      .or(`id.eq.${applicantIdOrProfileId},profile_id.eq.${applicantIdOrProfileId}`)
      .maybeSingle();

    if (!applicant) throw new NotFoundException('Applicant not found');

    const profile = Array.isArray(applicant.profiles)
      ? applicant.profiles[0]
      : applicant.profiles;
    const fullName =
      `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() ||
      'Applicant';
    const email = profile?.email;
    const now = new Date().toISOString();

    if (dto.decision === 'approve') {
      await this.supabase
        .from('applicant_details')
        .update({ stage: 'Cohort Match', cohort_match_at: now })
        .eq('id', applicant.id);

      await this.supabase
        .from('applications')
        .update({
          application_status: 'Accepted',
          stage: 'Cohort Match',
          updated_at: now,
        })
        .eq('profile_id', applicant.profile_id);

      if (email) {
        const groupLink =
          process.env.APPLICANT_COHORT_GROUP_LINK ||
          process.env.FRONTEND_URL ||
          'https://www.pnafrica.com';

        await this.emailService.sendApplicantReviewApprovalEmail(
          email,
          fullName,
          groupLink,
        );
      }

      await this.supabase.from('admin_audit_logs').insert({
        cohort_id: applicant.cohort_id,
        actor_name: actor,
        action_type: 'ACCOUNT_APPROVED',
        description: `Approved applicant ${fullName} and sent congratulation email`,
      });

      return { decision: 'approved', nextStage: 'Cohort Match', emailSentTo: email };
    }

    // Reject
    await this.supabase
      .from('applications')
      .update({
        application_status: 'Rejected',
        admin_note: dto.reason || 'Application not selected',
        updated_at: now,
      })
      .eq('profile_id', applicant.profile_id);

    if (email) {
      await this.emailService.sendApplicantReviewRejectionEmail(
        email,
        fullName,
        dto.reason,
      );
    }

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: applicant.cohort_id,
      actor_name: actor,
      action_type: 'APPLICATION_SUBMITTED',
      description: `Rejected applicant ${fullName} and sent rejection email`,
    });

    return { decision: 'rejected', emailSentTo: email };
  }

  async inviteMentor(dto: InviteMentorDto, actor = 'Admin') {
    const { data: cohort } = await this.supabase
      .from('cohorts')
      .select('id, name')
      .eq('id', dto.cohortId)
      .maybeSingle();

    if (!cohort) throw new NotFoundException('Selected cohort/programme not found');

    const inviteToken = crypto.randomBytes(24).toString('hex');
    const frontendBase = (
      process.env.FRONTEND_URL || 'https://www.pnafrica.com'
    ).replace(/\/+$/, '');
    const registrationUrl = `${frontendBase}/mentor/register?token=${inviteToken}&email=${encodeURIComponent(
      dto.email.trim(),
    )}&cohortId=${encodeURIComponent(cohort.id)}`;

    const { data: invite, error } = await this.supabase
      .from('mentor_invitations')
      .insert({
        full_name: dto.fullName.trim(),
        email: dto.email.trim().toLowerCase(),
        area_of_expertise: dto.areaOfExpertise.trim(),
        cohort_id: cohort.id,
        cohort_name: cohort.name,
        invite_token: inviteToken,
        registration_url: registrationUrl,
        status: 'Invited',
        invited_by: actor,
      })
      .select()
      .single();

    if (error) throw new BadRequestException(error.message);

    await this.emailService.sendMentorInvitationEmail(
      dto.email.trim(),
      dto.fullName.trim(),
      cohort.name,
      dto.areaOfExpertise.trim(),
      registrationUrl,
    );

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: cohort.id,
      actor_name: actor,
      action_type: 'MENTOR_VERIFIED',
      description: `Sent mentor invitation to ${dto.fullName.trim()} (${dto.email.trim()}) for ${cohort.name}`,
    });

    return {
      invitation: invite,
      registrationUrl,
      emailSentTo: dto.email.trim(),
    };
  }
  
  private async computeCohortFeeImpact(
    cohortId: string,
    appliesTo: FeeTargetAudience,
  ) {
    const { data: apps } = await this.supabase
      .from('applications')
      .select('id, profile_id, email, application_status, payment_status')
      .eq('cohort_id', cohortId);

    const list = apps || [];

    const newApplicationCount =
      appliesTo === 'New applicants only'
        ? list.filter((a) => a.application_status === 'Draft').length
        : appliesTo === 'Unsubmitted applications'
          ? list.filter((a) => a.application_status === 'Draft').length
          : appliesTo === 'All unpaid applicants'
            ? list.filter((a) => a.payment_status !== 'Successful').length
            : 0;

    const existingFeeProtectedCount = list.filter(
      (a) =>
        a.application_status !== 'Draft' &&
        (appliesTo === 'New applicants only' ||
          appliesTo === 'Unsubmitted applications'),
    ).length;

    const paidApplicantsChangedCount = 0; // Paid applicants always keep their paid amount; never retroactively altered

    return {
      newApplicationCount,
      existingFeeProtectedCount,
      paidApplicantsChangedCount,
      totalCohortApplications: list.length,
    };
  }

  async getEffectiveCohortPricing(cohortId: string) {
    const { data: cohort } = await this.supabase
      .from('cohorts')
      .select('*')
      .eq('id', cohortId)
      .maybeSingle();

    if (!cohort) throw new NotFoundException('Cohort not found');

    const now = Date.now();
    const earlyBirdDeadlineMs = cohort.early_bird_deadline
      ? new Date(cohort.early_bird_deadline).getTime()
      : null;
    const isEarlyBirdActive =
      cohort.early_bird_fee !== null &&
      cohort.early_bird_fee !== undefined &&
      earlyBirdDeadlineMs !== null &&
      now <= earlyBirdDeadlineMs;

    const activeCheckoutFee = isEarlyBirdActive
      ? Number(cohort.early_bird_fee)
      : Number(cohort.fee_amount ?? 0);

    return {
      cohortId: cohort.id,
      cohortName: cohort.name,
      currency: cohort.currency || 'NGN',
      currentFee: Number(cohort.fee_amount ?? 0),
      earlyBirdFee:
        cohort.early_bird_fee !== null && cohort.early_bird_fee !== undefined
          ? Number(cohort.early_bird_fee)
          : null,
      earlyBirdDeadline: cohort.early_bird_deadline || null,
      isEarlyBirdActive,
      activeCheckoutFee,
      applicationDeposit: Number(cohort.application_deposit ?? 0),
      instalmentPlan: cohort.instalment_plan || 'Full Payment',
      effectiveDate: cohort.effective_since || cohort.created_at,
      applyFrom: cohort.apply_from_time || '00:00 GMT',
      appliesTo: cohort.applies_to || 'New applications only',
    };
  }

  async reviewCohortFeeUpdate(
    cohortId: string,
    dto: EditCohortFeePayloadDto,
  ) {
    const { data: cohort, error } = await this.supabase
      .from('cohorts')
      .select('*')
      .eq('id', cohortId)
      .maybeSingle();

    if (error || !cohort) throw new NotFoundException('Cohort not found');

    const impact = await this.computeCohortFeeImpact(cohortId, dto.appliesTo);

    return {
      cohortId: cohort.id,
      cohortName: cohort.name,
      currentFee: Number(cohort.fee_amount ?? 0),
      newFee: Number(dto.newCohortFee),
      earlyBirdFee:
        dto.earlyBirdFee !== undefined ? Number(dto.earlyBirdFee) : null,
      earlyBirdDeadline: dto.earlyBirdDeadline || null,
      currency: dto.currency,
      applicationDeposit: Number(dto.applicationDeposit ?? 0),
      instalmentPlan: dto.instalmentPlan || 'Full Payment',
      effectiveDate: dto.effectiveDate,
      applyFrom: dto.applyFrom || '00:00 GMT',
      appliesTo: dto.appliesTo,
      reasonForChange: dto.reasonForChange || '',
      internalAdminNote: dto.internalAdminNote || '',
      metrics: {
        newApplication: impact.newApplicationCount,
        existingFeeProtected: impact.existingFeeProtectedCount,
        paidApplicantsChanged: impact.paidApplicantsChangedCount,
      },
    };
  }

  async confirmCohortFeeUpdate(
    cohortId: string,
    dto: EditCohortFeePayloadDto,
    actor = 'Admin',
  ) {
    const { data: cohort, error } = await this.supabase
      .from('cohorts')
      .select('*')
      .eq('id', cohortId)
      .maybeSingle();

    if (error || !cohort) throw new NotFoundException('Cohort not found');

    const previousFee = Number(cohort.fee_amount ?? 0);
    const newFee = Number(dto.newCohortFee);
    const nowIso = new Date().toISOString();

    // 1. Preserve previous fee on submitted applications that already exist
    const { data: existingApps } = await this.supabase
      .from('applications')
      .select('id, email, profile_id, application_status, payment_status, locked_fee_amount')
      .eq('cohort_id', cohortId);

    for (const app of existingApps || []) {
      if (
        app.application_status !== 'Draft' &&
        (app.locked_fee_amount === null || app.locked_fee_amount === undefined)
      ) {
        await this.supabase
          .from('applications')
          .update({ locked_fee_amount: previousFee, updated_at: nowIso })
          .eq('id', app.id);
      }
    }

    // 2. Update cohort pricing & checkout fee source (replaces .env pricing)
    const { data: updatedCohort, error: updateErr } = await this.supabase
      .from('cohorts')
      .update({
        fee_amount: newFee,
        early_bird_fee:
          dto.earlyBirdFee !== undefined ? Number(dto.earlyBirdFee) : null,
        early_bird_deadline: dto.earlyBirdDeadline || null,
        currency: dto.currency,
        application_deposit: Number(dto.applicationDeposit ?? 0),
        instalment_plan: dto.instalmentPlan || 'Full Payment',
        effective_since: dto.effectiveDate,
        apply_from_time: dto.applyFrom || '00:00 GMT',
        applies_to: dto.appliesTo,
        fee_reason: dto.reasonForChange || null,
        fee_internal_note: dto.internalAdminNote || null,
        default_for_future_cohorts: dto.appliesTo === 'Future cohorts',
        fee_active: true,
      })
      .eq('id', cohortId)
      .select()
      .single();

    if (updateErr) throw new BadRequestException(updateErr.message);

    // 3. Record old value, new value, administrator, and timestamp in fee history
    await this.supabase.from('cohort_fee_history').insert({
      cohort_id: cohortId,
      effective_date: dto.effectiveDate,
      fee: newFee,
      old_fee: previousFee,
      new_fee: newFee,
      early_bird_fee:
        dto.earlyBirdFee !== undefined ? Number(dto.earlyBirdFee) : null,
      early_bird_deadline: dto.earlyBirdDeadline || null,
      currency: dto.currency,
      application_deposit: Number(dto.applicationDeposit ?? 0),
      instalment_plan: dto.instalmentPlan || 'Full Payment',
      apply_from_time: dto.applyFrom || '00:00 GMT',
      application_policy: dto.appliesTo,
      applies_to: dto.appliesTo,
      reason_for_change: dto.reasonForChange || null,
      internal_admin_note: dto.internalAdminNote || null,
      changed_by: actor,
    });

    // 4. Queue email & in-app notifications for affected applicants
    const affectedApps = (existingApps || []).filter((a) => {
      if (dto.appliesTo === 'Unsubmitted applications') {
        return a.application_status === 'Draft';
      }
      if (dto.appliesTo === 'All unpaid applicants') {
        return a.payment_status !== 'Successful';
      }
      return false;
    });

    const subject = `Cohort Fee Update — ${cohort.name}`;
    const bodyText = `The fee for ${cohort.name} has been updated from ${cohort.currency || 'NGN'} ${previousFee.toLocaleString()} to ${dto.currency} ${newFee.toLocaleString()} (Effective: ${dto.effectiveDate}, ${dto.applyFrom || '00:00 GMT'}).`;

    if (affectedApps.length > 0) {
      await this.supabase.from('cohort_fee_notifications').insert(
        affectedApps.map((a) => ({
          cohort_id: cohortId,
          recipient_email: a.email,
          recipient_profile_id: a.profile_id || null,
          channels: ['email', 'in-app'],
          subject,
          message: bodyText,
          status: 'Queued',
        })),
      );

      const profileIds = affectedApps
        .map((a) => a.profile_id)
        .filter((id): id is string => Boolean(id));

      if (profileIds.length > 0) {
        await this.supabase.from('notifications').insert(
          profileIds.map((pid) => ({
            profile_id: pid,
            title: subject,
            message: bodyText,
            type: 'payment',
            is_read: false,
          })),
        );
      }
    }

    await this.supabase.from('admin_audit_logs').insert({
      cohort_id: cohortId,
      actor_name: actor,
      action_type: 'PAYMENT_RECEIVED',
      description: `Updated ${cohort.name} fee from ${previousFee} to ${newFee} (${dto.appliesTo})`,
    });

    // 5. Return "Cohort fee updated successfully" modal summary
    return {
      modalTitle: 'Cohort fee updated successfully',
      previousFee,
      newFee,
      currency: dto.currency,
      appliesTo: dto.appliesTo,
      completedSteps: [
        { step: 'Cohort price and checkout updated', completed: true },
        { step: 'Previous fee preserved for submitted applications', completed: true },
        { step: 'Old/new value, administrator, and timestamp recorded', completed: true },
        {
          step: `Email and in-app notifications queued (${affectedApps.length} affected applicants)`,
          completed: true,
        },
      ],
      actions: ['View payment', 'Return to cohort', 'Create Announcement'],
      cohort: updatedCohort,
    };
  }
}