import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { In, IsNull, MoreThanOrEqual, Not, And, LessThan } from 'typeorm';
import { MentorQuickScheduleMeetingDto, MentorQuickLeaveFeedbackDto } from './dto/mentor-dashboard.dto.js';
import {
  CreateBroadcastDto,
  ReviewDecisionDto,
  UpdateMentorSettingsDto,
  UpdateWeeklyHoursDto,
} from './dto/mentor-pages.dto.js';
import {
  cohortWeeks,
  fullName,
  menteeStatus,
  monthlyProgressDelta,
  startOfIsoWeek,
  startOfMonth,
  timeAgo,
  toRow,
} from './mentor.utils.js';
import { ApplicantDetailModelAction } from '../applicant/models/applicant-detail.model.js';
import { ApplicantProgressHistoryModelAction } from '../applicant/models/applicant-progress-history.model.js';
import { ApplicantProjectModelAction } from '../applicant/models/applicant-project.model.js';
import { CohortCalendarEventModelAction } from '../applicant/models/cohort-calendar-event.model.js';
import { LearningResourceModelAction } from '../applicant/models/learning-resource.model.js';
import { MessageModelAction } from '../applicant/models/message.model.js';
import { NotificationModelAction } from '../applicant/models/notification.model.js';
import { ProfileModelAction } from '../auth/models/profile.model.js';
import { MenteePrivateNoteModelAction } from './models/mentee-private-note.model.js';
import { MenteeSubmissionModelAction } from './models/mentee-submission.model.js';
import { MentorActivity, MentorActivityModelAction } from './models/mentor-activity.model.js';
import { MentorBroadcastModelAction } from './models/mentor-broadcast.model.js';
import { MentorNoteModelAction } from './models/mentor-note.model.js';
import { MentorSessionModelAction } from './models/mentor-session.model.js';
import { MentorWeeklyHourModelAction } from './models/mentor-weekly-hour.model.js';
import { Mentor, MentorModelAction } from './models/mentor.model.js';

/** Set by MentorGuard on req.mentor */
export type MentorCtx = { id: string; profileId: string };

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DEFAULT_REVIEW_CRITERIA = ['Meets brief requirements', 'Clear information hierarchy', 'Consistent component usage'];
const PRIVACY_POLICY_URL = 'https://pnafrica.com/privacy-policy';

@Injectable()
export class MentorService {
  private readonly logger = new Logger(MentorService.name);

  constructor(
    private readonly mentors: MentorModelAction,
    private readonly profiles: ProfileModelAction,
    private readonly applicants: ApplicantDetailModelAction,
    private readonly applicantProjects: ApplicantProjectModelAction,
    private readonly progressHistory: ApplicantProgressHistoryModelAction,
    private readonly submissions: MenteeSubmissionModelAction,
    private readonly privateNotes: MenteePrivateNoteModelAction,
    private readonly sessions: MentorSessionModelAction,
    private readonly notes: MentorNoteModelAction,
    private readonly activities: MentorActivityModelAction,
    private readonly broadcasts: MentorBroadcastModelAction,
    private readonly weeklyHours: MentorWeeklyHourModelAction,
    private readonly notifications: NotificationModelAction,
    private readonly messages: MessageModelAction,
    private readonly cohortEvents: CohortCalendarEventModelAction,
    private readonly resources: LearningResourceModelAction,
  ) {}

  private async assertAssigned(mentorId: string, menteeId: string) {
    if (!(await this.applicants.count({ profileId: menteeId, mentorId }))) {
      throw new NotFoundException('Assigned mentee not found');
    }
  }

  // The main write is already saved by now, so a failure here is logged: throwing would make the mentor retry it
  private async logAndNotify(
    mentorId: string,
    activity: { title: string; type: MentorActivity['activityType'] },
    notification?: { profileId: string; title: string; message: string },
  ) {
    const results = await Promise.allSettled([
      this.activities.create({ mentorId, activityTitle: activity.title, activityType: activity.type }),
      notification && this.notifications.create({ ...notification, type: 'mentor' }),
    ]);
    for (const r of results) if (r.status === 'rejected') this.logger.error(r.reason);
  }

  private async responseRate(mentorId: string): Promise<number> {
    const [total, reviewed] = await Promise.all([
      this.submissions.count({ mentorId }),
      this.submissions.count({ mentorId, status: Not('Pending Review') }),
    ]);
    return total ? Math.round((reviewed / total) * 100) : 100;
  }

  // ==========================================
  // DASHBOARD
  // ==========================================
  async getDashboard(mentor: MentorCtx) {
    const [menteesData, reviewsData, sessionsData, responseRatePercentage, activitiesData] = await Promise.all([
      this.applicants.findAll({ where: { mentorId: mentor.id }, relations: { profile: true, cohort: true } }),
      this.submissions.findAll({
        where: { mentorId: mentor.id, status: 'Pending Review' },
        relations: { mentee: true },
        order: { submittedAt: 'DESC' },
      }),
      this.sessions.findAll({
        where: { mentorId: mentor.id, status: 'Scheduled', sessionDate: MoreThanOrEqual(new Date()) },
        relations: { profile: true },
        order: { sessionDate: 'ASC' },
      }),
      this.responseRate(mentor.id),
      this.activities.findAll({ where: { mentorId: mentor.id }, order: { createdAt: 'DESC' }, take: 10 }),
    ]);

    const assignedMentees = menteesData.map((m) => ({
      menteeId: m.profileId,
      name: fullName(m.profile),
      pic: m.profile.avatarUrl || null,
      registeredProfession: m.profession,
      registeredCohort: m.cohort?.name || 'Unassigned Cohort',
      status: menteeStatus(m.completionPercentage || 0),
    }));

    const pendingReviews = reviewsData.map((r) => {
      const menteeName = fullName(r.mentee);
      return {
        submissionId: r.id,
        displayTitle: `${r.title} - By ${menteeName}`,
        title: r.title,
        menteeName,
        submissionUrl: r.submissionUrl,
        submittedAt: r.submittedAt,
      };
    });

    const calendar = sessionsData.map((s) => ({
      id: s.id,
      title: s.sessionTitle,
      menteeName: fullName(s.profile),
      date: s.sessionDate,
      meetingLink: s.meetingLink,
    }));

    const recentActivity = activitiesData.map((a) => ({
      id: a.id,
      title: a.activityTitle,
      type: a.activityType,
      timeAgo: timeAgo(a.createdAt),
      createdAt: a.createdAt,
    }));

    return {
      assignedMenteesCount: assignedMentees.length,
      pendingReviewsCount: pendingReviews.length,
      upcomingMeetingsCount: calendar.length,
      responseRatePercentage,
      assignedMentees,
      calendar,
      pendingReviews,
      recentActivity,
    };
  }

  async getNotifications(mentor: MentorCtx) {
    const data = await this.notifications.findAll({
      select: { id: true, title: true, message: true, type: true, isRead: true, createdAt: true },
      where: { profileId: mentor.profileId },
      order: { createdAt: 'DESC' },
      take: 50,
    });

    return {
      unreadCount: data.filter((n) => !n.isRead).length,
      notifications: data.map((n) => ({ ...toRow(n), timeAgo: timeAgo(n.createdAt) })),
    };
  }

  // ==========================================
  // ASSIGNED MENTEES
  // ==========================================
  async getAssignedMenteesTable(mentor: MentorCtx, status?: 'on_track' | 'needs_attention') {
    const menteesData = await this.applicants.findAll({
      where: { mentorId: mentor.id },
      relations: { profile: true },
    });

    const mentees = await Promise.all(
      menteesData.map(async (m) => {
        const latestMsg = await this.messages.findOne({
          where: [{ senderId: m.profileId }, { recipientId: m.profileId }],
          order: { createdAt: 'DESC' },
        });

        return {
          menteeId: m.profileId,
          pic: m.profile.avatarUrl || null,
          name: fullName(m.profile),
          program: m.profession,
          status: menteeStatus(m.completionPercentage || 0),
          lastActivity: timeAgo(latestMsg?.createdAt || m.profile.updatedAt),
        };
      }),
    );

    const wanted = status === 'on_track' ? 'On Track' : status === 'needs_attention' ? 'Needs Attention' : null;
    return { mentees: wanted ? mentees.filter((m) => m.status === wanted) : mentees };
  }

  async getMenteeDetail(mentor: MentorCtx, menteeId: string) {
    const detail = await this.applicants.findOne({
      where: { profileId: menteeId, mentorId: mentor.id },
      relations: { profile: true, cohort: true },
    });
    if (!detail) throw new NotFoundException('Assigned mentee not found');

    const [projects, privateNotes] = await Promise.all([
      this.applicantProjects.findAll({ where: { profileId: menteeId }, relations: { project: true } }),
      this.privateNotes.findAll({ where: { menteeId, mentorId: mentor.id }, order: { createdAt: 'DESC' } }),
    ]);

    const weeks = cohortWeeks(detail.cohort?.startDate, detail.cohort?.endDate);

    return {
      menteeId: detail.profileId,
      pic: detail.profile.avatarUrl || null,
      name: fullName(detail.profile),
      registeredProfession: detail.profession,
      cohort: detail.cohort?.name || 'Active Cohort',
      cohortProgressPercentage: detail.completionPercentage || 0,
      currentWeek: weeks?.currentWeek ?? null,
      totalWeeks: weeks?.totalWeeks ?? null,
      messageRoute: `/mentor/messages/${detail.profileId}`,
      projects: projects.map((p) => ({
        projectId: p.projectId,
        projectName: p.project.name || 'Cohort Project',
        status: p.status === 'Completed' ? 'Completed' : 'In Review',
      })),
      privateNotes: privateNotes.map((n) => ({ id: n.id, note: n.note, createdAt: n.createdAt })),
    };
  }

  // ==========================================
  // MENTEE ANALYTICS
  // ==========================================
  async getAnalytics(mentor: MentorCtx) {
    const [mentees, mentorRow, responseRatePercentage, reviewed] = await Promise.all([
      this.applicants.findAll({ where: { mentorId: mentor.id }, relations: { profile: true } }),
      this.mentors.findById(mentor.id),
      this.responseRate(mentor.id),
      this.submissions.findAll({ where: { mentorId: mentor.id, reviewedAt: Not(IsNull()) } }),
    ]);

    const history = await this.progressHistory.findAll({
      where: { profileId: In(mentees.map((m) => m.profileId)) },
      order: { recordedAt: 'ASC' },
    });

    const monthStart = startOfMonth(new Date());
    const progress = mentees.map((m) => {
      const current = m.completionPercentage || 0;
      const rows = history.filter((h) => h.profileId === m.profileId);
      return {
        menteeId: m.profileId,
        name: fullName(m.profile),
        completionPercentage: current,
        changeThisMonth: monthlyProgressDelta(rows, current, monthStart),
      };
    });

    const avgCompletionRate = progress.length
      ? Math.round(progress.reduce((s, p) => s + p.completionPercentage, 0) / progress.length)
      : 0;

    const reviewDays = reviewed.map((r) => (r.reviewedAt!.getTime() - r.submittedAt.getTime()) / 86400000);
    const avgDaysToReview = reviewDays.length
      ? Math.round((reviewDays.reduce((s, d) => s + d, 0) / reviewDays.length) * 10) / 10
      : null;

    const ratingsCount = mentorRow?.ratingsCount || 0;

    return {
      avgCompletionRate,
      // null until at least one mentee has rated (column default is a placeholder, not a real rating)
      avgMenteeSatisfaction: ratingsCount ? Number(mentorRow!.rating.toFixed(1)) : null,
      ratingsCount,
      responseRatePercentage,
      avgDaysToReview,
      progress,
    };
  }

  // ==========================================
  // REVIEWS QUEUE + PROJECT VALIDATION
  // ==========================================
  async getReviewQueue(mentor: MentorCtx) {
    const reviews = await this.submissions.findAll({
      where: { mentorId: mentor.id, status: 'Pending Review' },
      relations: { mentee: true },
      order: { submittedAt: 'DESC' },
    });

    return {
      reviews: reviews.map((r) => ({
        submissionId: r.id,
        title: r.title,
        menteeName: fullName(r.mentee),
        submittedAt: r.submittedAt,
        submittedAgo: timeAgo(r.submittedAt),
        dueAt: r.dueAt,
      })),
    };
  }

  async getReview(mentor: MentorCtx, submissionId: string) {
    const s = await this.submissions.findOne({
      where: { id: submissionId, mentorId: mentor.id },
      relations: { mentee: true },
    });
    if (!s) throw new NotFoundException('Submission not found');

    return {
      submissionId: s.id,
      title: s.title,
      submissionUrl: s.submissionUrl,
      status: s.status,
      menteeId: s.menteeId,
      menteeName: fullName(s.mentee),
      submittedAt: s.submittedAt,
      dueAt: s.dueAt,
      criteria: DEFAULT_REVIEW_CRITERIA,
      checkedCriteria: s.reviewCriteria || [],
      feedback: s.reviewFeedback,
      reviewedAt: s.reviewedAt,
    };
  }

  async decideReview(mentor: MentorCtx, submissionId: string, dto: ReviewDecisionDto) {
    const submission = await this.submissions.findOne({ where: { id: submissionId, mentorId: mentor.id } });
    if (!submission) throw new NotFoundException('Submission not found');

    const approved = dto.decision === 'approve';

    // Approving a project submission completes the mentee's project. Done first, so if it fails
    // the submission stays in the queue and the mentor can retry.
    if (approved && submission.projectId) {
      await this.applicantProjects.updateMany(
        { profileId: submission.menteeId, projectId: submission.projectId },
        { status: 'Completed' },
      );
    }

    await this.submissions.update(submissionId, {
      status: approved ? 'Validated' : 'Changes Requested',
      reviewFeedback: dto.feedback ?? null,
      reviewCriteria: dto.criteria ?? [],
      reviewedAt: new Date(),
    });

    await this.logAndNotify(
      mentor.id,
      { title: `${approved ? 'Approved' : 'Requested changes on'}: ${submission.title}`, type: approved ? 'Validation' : 'Review' },
      {
        profileId: submission.menteeId,
        title: approved ? 'Submission Approved' : 'Changes Requested',
        message: approved
          ? `Your mentor approved "${submission.title}".${dto.feedback ? ` ${dto.feedback}` : ''}`
          : `Your mentor requested changes on "${submission.title}": ${dto.feedback}`,
      },
    );

    return { message: approved ? 'Submission approved' : 'Changes requested' };
  }

  // ==========================================
  // FEEDBACK
  // ==========================================
  async getFeedbackHistory(mentor: MentorCtx) {
    const feedback = await this.notes.findAll({
      where: { mentorId: mentor.id },
      relations: { profile: true },
      order: { createdAt: 'DESC' },
      take: 100,
    });

    return {
      feedback: feedback.map((f) => ({
        id: f.id,
        menteeId: f.profileId,
        menteeName: fullName(f.profile),
        note: f.note,
        createdAt: f.createdAt,
      })),
    };
  }

  async leaveFeedback(mentor: MentorCtx, dto: MentorQuickLeaveFeedbackDto) {
    await this.assertAssigned(mentor.id, dto.menteeId);

    const feedback = await this.notes.create({ mentorId: mentor.id, profileId: dto.menteeId, note: dto.note });

    await this.logAndNotify(
      mentor.id,
      { title: 'Left mentorship feedback note for mentee', type: 'Feedback' },
      { profileId: dto.menteeId, title: 'New Mentor Feedback', message: dto.note },
    );

    return { message: 'Feedback left successfully', feedback: toRow(feedback) };
  }

  // ==========================================
  // SESSIONS + CALENDAR
  // ==========================================
  async scheduleSession(mentor: MentorCtx, dto: MentorQuickScheduleMeetingDto) {
    await this.assertAssigned(mentor.id, dto.menteeId);

    const session = await this.sessions.create({
      mentorId: mentor.id,
      profileId: dto.menteeId,
      sessionTitle: dto.sessionTitle,
      sessionDate: new Date(dto.sessionDate),
      status: 'Scheduled',
      meetingLink: dto.meetingLink || 'https://meet.google.com/pna-mentorship',
    });

    await this.logAndNotify(
      mentor.id,
      { title: `Scheduled meeting: ${dto.sessionTitle}`, type: 'Meeting' },
      {
        profileId: dto.menteeId,
        title: 'New Mentorship Meeting Scheduled',
        message: `Your mentor scheduled "${dto.sessionTitle}" for ${new Date(dto.sessionDate).toLocaleString()}.`,
      },
    );

    return { message: 'Meeting scheduled successfully', session: toRow(session) };
  }

  async getCalendar(mentor: MentorCtx) {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const [sessions, reviews, mentees] = await Promise.all([
      this.sessions.findAll({
        where: { mentorId: mentor.id, status: 'Scheduled', sessionDate: MoreThanOrEqual(now) },
        relations: { profile: true },
      }),
      this.submissions.findAll({
        where: { mentorId: mentor.id, status: 'Pending Review', dueAt: MoreThanOrEqual(today) },
        relations: { mentee: true },
      }),
      this.applicants.findAll({ where: { mentorId: mentor.id, cohortId: Not(IsNull()) } }),
    ]);

    const events = await this.cohortEvents.findAll({
      where: { cohortId: In(mentees.map((m) => m.cohortId)), eventDate: MoreThanOrEqual(now) },
    });

    const items = [
      ...sessions.map((s) => ({
        id: s.id,
        type: 'meeting',
        title: s.sessionTitle,
        menteeName: fullName(s.profile),
        date: s.sessionDate,
        meetingLink: s.meetingLink,
      })),
      ...reviews.map((r) => ({
        id: r.id,
        type: 'review_due',
        title: `${r.title} review due`,
        menteeName: fullName(r.mentee),
        date: r.dueAt!,
      })),
      ...events.map((e) => ({
        id: e.id,
        type: 'event',
        title: e.title,
        eventType: e.eventType,
        description: e.description,
        date: e.eventDate,
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());

    return { items };
  }

  // ==========================================
  // AVAILABILITY MANAGER
  // ==========================================
  async getAvailability(mentor: MentorCtx) {
    const weekStart = startOfIsoWeek(new Date());
    const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);

    const [rows, mentorRow, booked] = await Promise.all([
      this.weeklyHours.findAll({ where: { mentorId: mentor.id } }),
      this.mentors.findById(mentor.id),
      this.sessions.count({
        mentorId: mentor.id,
        status: In(['Scheduled', 'In Session', 'Completed']),
        sessionDate: And(MoreThanOrEqual(weekStart), LessThan(weekEnd)),
      }),
    ]);

    const byDay = new Map(rows.map((r) => [r.dayOfWeek, r]));
    const weeklyHours = DAY_NAMES.map((dayName, i) => {
      const r = byDay.get(i + 1);
      return {
        day: i + 1,
        dayName,
        enabled: Boolean(r?.enabled),
        startTime: r?.startTime?.slice(0, 5) ?? null,
        endTime: r?.endTime?.slice(0, 5) ?? null,
      };
    });

    return {
      weeklyHours,
      weeklyCapacity: { booked, capacity: mentorRow?.weeklyCapacity || 10 },
    };
  }

  async updateAvailability(mentor: MentorCtx, dto: UpdateWeeklyHoursDto) {
    for (const d of dto.days) {
      if (d.enabled && d.startTime! >= d.endTime!) {
        throw new BadRequestException(`${DAY_NAMES[d.day - 1]}: startTime must be before endTime`);
      }
    }

    if (dto.days.length) {
      await this.weeklyHours.upsert(
        dto.days.map((d) => ({
          mentorId: mentor.id,
          dayOfWeek: d.day,
          enabled: d.enabled,
          startTime: d.enabled ? d.startTime : null,
          endTime: d.enabled ? d.endTime : null,
        })),
        ['mentorId', 'dayOfWeek'],
      );
    }

    return this.getAvailability(mentor);
  }

  // ==========================================
  // COHORT BROADCAST
  // ==========================================
  async getBroadcasts(mentor: MentorCtx) {
    const [broadcasts, assignedMenteesCount] = await Promise.all([
      this.broadcasts.findAll({ where: { mentorId: mentor.id }, order: { createdAt: 'DESC' }, take: 50 }),
      this.applicants.count({ mentorId: mentor.id }),
    ]);

    return {
      assignedMenteesCount,
      broadcasts: broadcasts.map((b) => ({
        id: b.id,
        message: b.message,
        recipientsCount: b.recipientsCount,
        createdAt: b.createdAt,
        timeAgo: timeAgo(b.createdAt),
      })),
    };
  }

  async sendBroadcast(mentor: MentorCtx, dto: CreateBroadcastDto) {
    const mentees = await this.applicants.findAll({ where: { mentorId: mentor.id } });
    if (!mentees.length) throw new BadRequestException('You have no assigned mentees to broadcast to');

    const broadcast = await this.broadcasts.create({
      mentorId: mentor.id,
      message: dto.message,
      recipientsCount: mentees.length,
    });
    await this.notifications.createMany(
      mentees.map((m) => ({
        profileId: m.profileId,
        title: 'Message from your mentor',
        message: dto.message,
        type: 'mentor' as const,
      })),
    );

    await this.logAndNotify(mentor.id, { title: `Sent broadcast to ${mentees.length} mentees`, type: 'Broadcast' });

    return { message: 'Broadcast sent', broadcast: toRow(broadcast) };
  }

  // ==========================================
  // RESOURCE LIBRARY
  // ==========================================
  async getResources() {
    const data = await this.resources.findAll({ where: { audience: 'mentor' }, order: { title: 'ASC' } });

    const groups = new Map<string, any[]>();
    for (const r of data) {
      if (!groups.has(r.category)) groups.set(r.category, []);
      groups.get(r.category)!.push({
        id: r.id,
        title: r.title,
        description: r.description,
        fileType: r.fileType,
        downloadUrl: r.fileUrl,
      });
    }
    return { categories: [...groups].map(([category, resources]) => ({ category, resources })) };
  }

  // ==========================================
  // SETTINGS
  // ==========================================
  async getSettings(mentor: MentorCtx) {
    const [profile, mentorRow] = await Promise.all([
      this.profiles.findById(mentor.profileId),
      this.mentors.findById(mentor.id),
    ]);

    return {
      fullName: fullName(profile),
      email: profile?.email ?? null, // read-only
      weeklyCapacity: mentorRow?.weeklyCapacity ?? 10,
      showProfileToMentees: mentorRow?.showProfileToMentees ?? true,
      privacyPolicyUrl: PRIVACY_POLICY_URL,
    };
  }

  async updateSettings(mentor: MentorCtx, dto: UpdateMentorSettingsDto) {
    if (dto.fullName !== undefined) {
      const [firstName, ...rest] = dto.fullName.trim().split(/\s+/);
      await this.profiles.update(mentor.profileId, { firstName, lastName: rest.join(' ') });
    }

    const patch: Partial<Mentor> = {};
    if (dto.weeklyCapacity !== undefined) patch.weeklyCapacity = dto.weeklyCapacity;
    if (dto.showProfileToMentees !== undefined) patch.showProfileToMentees = dto.showProfileToMentees;
    if (Object.keys(patch).length) await this.mentors.update(mentor.id, patch);

    return this.getSettings(mentor);
  }

  async downloadMyData(mentor: MentorCtx) {
    const mine = { where: { mentorId: mentor.id } };
    const [profile, mentorRow, sessions, feedback, broadcasts, weeklyHours] = await Promise.all([
      this.profiles.findById(mentor.profileId),
      this.mentors.findById(mentor.id),
      this.sessions.findAll(mine),
      this.notes.findAll(mine),
      this.broadcasts.findAll(mine),
      this.weeklyHours.findAll(mine),
    ]);

    return {
      message: 'User data compiled successfully for download',
      exportData: {
        profile: profile && toRow(profile),
        mentor: mentorRow && toRow(mentorRow),
        sessions: sessions.map(toRow),
        feedback: feedback.map(toRow),
        broadcasts: broadcasts.map(toRow),
        weeklyHours: weeklyHours.map(toRow),
        exportedAt: new Date().toISOString(),
      },
    };
  }
}
