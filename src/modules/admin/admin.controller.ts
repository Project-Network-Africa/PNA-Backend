import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminGuard } from '../auth/guards/admin.guard.js';
import { AdminService } from './admin.service.js';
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
import {
    AdminAnalyticsQueryDto,
} from './dto/admin-analytics.dto.js'
import {
    AdminContentQueryDto,
    CreateAdminContentDto,
    UpdateAdminContentDto,
    BulkContentActionDto,
} from './dto/admin-content.dto.js'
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
  DispatchNotificationDto,
  SaveNotificationTemplateDto,
  CreateScheduledReportDto,
  CustomReportBuilderDto,
  GeneratePresetReportDto,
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

@ApiTags('Admin Portal - Dashboard')
@ApiBearerAuth('JWT-auth')
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({
    summary:
      'Get complete Admin Dashboard overview (Metrics, Funnel, Urgent Actions, Cohort Health, Mentor Capacity, Employer Activity, Payments, Alerts, Audit Logs)',
  })
  async getDashboard(@Query() query: AdminDashboardQueryDto) {
    return this.adminService.getDashboardOverview(query);
  }

  @Get('dashboard/export')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="pna-admin-dashboard-report.csv"')
  @ApiOperation({ summary: 'Export filtered Admin Dashboard report as CSV' })
  async exportReport(@Query() query: AdminDashboardQueryDto) {
    return this.adminService.exportDashboardReportCsv(query);
  }

  // Quick Action 1: Create Cohort (Group)
  @Post('cohorts')
  @ApiOperation({ summary: 'Quick Action: Create a new cohort group' })
  async createCohort(@Body() dto: CreateCohortDto) {
    return this.adminService.createCohort(dto);
  }

  // Quick Action 3: Publish CMS Content
  @Post('content/publish')
  @ApiOperation({ summary: 'Quick Action: Publish announcement or CMS content' })
  async publishContent(@Body() dto: PublishContentDto) {
    return this.adminService.publishContent(dto);
  }

  // Urgent Action Resolver (Mentor, Employer, Failed Payment)
  @Patch('urgent-actions/:category/:id')
  @ApiOperation({ summary: 'Resolve, approve, or verify an urgent dashboard action item' })
  async resolveUrgentAction(
    @Param('category') category: 'mentor' | 'employer' | 'review' | 'payment',
    @Param('id') id: string,
    @Body('status') status: 'Approved' | 'Verified' | 'Rejected' | 'Resolved',
  ) {
    return this.adminService.resolveUrgentAction(category, id, status);
  }

  @Get('applicants')
  @ApiOperation({
    summary:
      'Get Admin Applicants page metrics, search/filter options, and tabular applicant rows',
  })
  async getApplicants(@Query() query: AdminApplicantsQueryDto) {
    return this.adminService.getApplicantsPageData(query);
  }

  @Get('applicants/export')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="pna-admin-applicants.csv"')
  @ApiOperation({ summary: 'Export filtered applicants list as CSV' })
  async exportApplicants(@Query() query: AdminApplicantsQueryDto) {
    return this.adminService.exportApplicantsCsv(query);
  }

  @Patch('applicants/:id/assign-mentor')
  @ApiOperation({ summary: 'Assign a mentor to an unassigned applicant' })
  async assignMentor(
    @Param('id') id: string,
    @Body() dto: AssignApplicantMentorDto,
  ) {
    return this.adminService.assignMentorToApplicant(id, dto);
  }

  @Patch('applicants/:id/resolve-risk')
  @ApiOperation({ summary: 'Resolve high risk issues for an applicant' })
  async resolveApplicantRisk(
    @Param('id') id: string,
    @Body() dto: ResolveApplicantRiskDto,
  ) {
    return this.adminService.resolveApplicantRisk(id, dto);
  }

  @Get('mentors')
  @ApiOperation({
    summary:
      'Get Admin Mentors page metrics, search/filter controls, and tabular mentor rows',
  })
  async getMentors(@Query() query: AdminMentorsQueryDto) {
    return this.adminService.getMentorsPageData(query);
  }

  @Get('mentors/export')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="pna-admin-mentors.csv"')
  @ApiOperation({ summary: 'Export filtered mentors list as CSV' })
  async exportMentors(@Query() query: AdminMentorsQueryDto) {
    return this.adminService.exportMentorsCsv(query);
  }

  @Get('mentors/:id')
  @ApiOperation({ summary: 'View mentor details, assigned mentees, and submissions' })
  async getMentorDetail(@Param('id') id: string) {
    return this.adminService.getMentorDetailById(id);
  }

  @Post('mentors/:id/reviews/:submissionId')
  @ApiOperation({ summary: 'Review or validate an overdue mentee submission for a mentor' })
  async reviewMentorSubmission(
    @Param('id') mentorId: string,
    @Param('submissionId') submissionId: string,
    @Body('status') status: 'Reviewed' | 'Validated',
    @Body('reviewFeedback') reviewFeedback?: string,
  ) {
    return this.adminService.reviewMentorSubmission(
      mentorId,
      submissionId,
      status || 'Reviewed',
      reviewFeedback,
    );
  }

  @Post('mentors/:id/contact')
  @ApiOperation({ summary: 'Send an in-app notification and email to a mentor' })
  async contactMentor(@Param('id') id: string, @Body() dto: ContactMentorDto) {
    return this.adminService.contactMentor(id, dto);
  }

  // ==========================================
  // ADMIN USERS PAGE ROUTES
  // ==========================================
  @Get('users')
  @ApiOperation({
    summary: 'Get Admin Users page metrics, filter controls, and tabular user rows',
  })
  async getUsers(@Query() query: AdminUsersQueryDto) {
    return this.adminService.getUsersPageData(query);
  }

  @Post('users')
  @ApiOperation({ summary: 'Create a new user account from the Admin Users page' })
  async createUser(@Body() dto: CreateAdminUserDto) {
    return this.adminService.createAdminUser(dto);
  }

  @Post('users/bulk-action')
  @ApiOperation({ summary: 'Run bulk actions on selected users' })
  async bulkUsersAction(@Body() dto: BulkUsersActionDto) {
    return this.adminService.bulkUsersAction(dto);
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'View user details and permission level' })
  async getUserById(@Param('id') id: string) {
    return this.adminService.getUserById(id);
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Manage/update user role or status' })
  async manageUser(@Param('id') id: string, @Body() dto: ManageAdminUserDto) {
    return this.adminService.manageUser(id, dto);
  }

  // ==========================================
  // ADMIN PROJECTS PAGE ROUTES
  // ==========================================
  @Get('projects')
  @ApiOperation({
    summary: 'Get Admin Projects page metrics, filter controls, and tabular project rows',
  })
  async getProjects(@Query() query: AdminProjectsQueryDto) {
    return this.adminService.getProjectsPageData(query);
  }

  @Post('projects')
  @ApiOperation({ summary: 'Create a new cohort project' })
  async createProject(@Body() dto: CreateAdminProjectDto) {
    return this.adminService.createAdminProject(dto);
  }

  @Get('projects/export')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="pna-admin-projects.csv"')
  @ApiOperation({ summary: 'Export filtered projects list as CSV' })
  async exportProjects(@Query() query: AdminProjectsQueryDto) {
    return this.adminService.exportProjectsCsv(query);
  }

  @Get('projects/:id/detail')
  @ApiOperation({ summary: 'Get full Project Details page payload for an admin' })
  async getProjectDetail(@Param('id') id: string) {
    return this.adminService.getProjectDetailPage(id);
  }

  @Patch('projects/:id/review')
  @ApiOperation({ summary: 'Review or approve a project' })
  async reviewProject(
    @Param('id') id: string,
    @Body() dto: ReviewAdminProjectDto,
  ) {
    return this.adminService.reviewAdminProject(id, dto);
  }

  @Get('cohorts')
  @ApiOperation({
    summary: 'Get Admin Cohorts page metrics, search/filter controls, and tabular cohort rows',
  })
  async getCohortsPage(@Query() query: AdminCohortsQueryDto) {
    return this.adminService.getCohortsPageData(query);
  }

  @Post('cohorts')
  @ApiOperation({ summary: 'Create a new cohort' })
  async createCohortPage(@Body() dto: CreateAdminCohortPageDto) {
    return this.adminService.createAdminCohortPage(dto);
  }

  @Get('cohorts/export')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="pna-admin-cohorts.csv"')
  @ApiOperation({ summary: 'Export filtered cohorts as CSV' })
  async exportCohortsPage(@Query() query: AdminCohortsQueryDto) {
    return this.adminService.exportCohortsCsv(query);
  }

  @Get('cohorts/:id')
  @ApiOperation({ summary: 'View cohort details, learners, projects, and curriculum modules' })
  async getCohortDetail(@Param('id') id: string) {
    return this.adminService.getCohortDetailById(id);
  }

  @Patch('cohorts/:id')
  @ApiOperation({ summary: 'Edit cohort details, schedule, capacity, or status' })
  async updateCohortPage(
    @Param('id') id: string,
    @Body() dto: UpdateAdminCohortPageDto,
  ) {
    return this.adminService.updateAdminCohortPage(id, dto);
  }

  // ==========================================
  // ADMIN CONTENT MANAGEMENT PAGE ROUTES
  // ==========================================
  @Get('content')
  @ApiOperation({
    summary: 'Get Admin Content Management metrics, filter/sort controls, and tabular items',
  })
  async getContentManagement(@Query() query: AdminContentQueryDto) {
    return this.adminService.getContentManagementPageData(query);
  }

  @Post('content')
  @ApiOperation({ summary: 'Create a new CMS content item' })
  async createContent(@Body() dto: CreateAdminContentDto) {
    return this.adminService.createAdminContent(dto);
  }

  @Post('content/bulk-action')
  @ApiOperation({ summary: 'Run bulk actions across selected CMS content items' })
  async bulkContentAction(@Body() dto: BulkContentActionDto) {
    return this.adminService.bulkContentAction(dto);
  }

  @Get('content/:id')
  @ApiOperation({ summary: 'View full details of a CMS content item' })
  async getContentById(@Param('id') id: string) {
    return this.adminService.getContentById(id);
  }

  @Patch('content/:id')
  @ApiOperation({ summary: 'Edit or review a CMS content item' })
  async updateContent(
    @Param('id') id: string,
    @Body() dto: UpdateAdminContentDto,
  ) {
    return this.adminService.updateAdminContent(id, dto);
  }

  // ==========================================
  // ADMIN ANALYTICS PAGE ROUTE
  // ==========================================
  @Get('analytics')
  @ApiOperation({
    summary:
      'Get Admin Analytics page metrics, application funnel, revenue trend, cohort performance, mentor performance, and employer activity',
  })
  async getAnalytics(@Query() query: AdminAnalyticsQueryDto) {
    return this.adminService.getAnalyticsPageData(query);
  }

  // ==========================================
  // ADMIN APPLICANT DETAIL ROUTES
  // ==========================================
  @Get('applicants/:id/detail')
  @ApiOperation({ summary: 'Get full Applicant Detail page payload' })
  async getApplicantDetail(@Param('id') id: string) {
    return this.adminService.getApplicantDetailById(id);
  }

  @Get('applicants/:id/audit-log')
  @ApiOperation({ summary: 'Get full audit log for a specific applicant' })
  async getApplicantAuditLog(@Param('id') id: string) {
    return this.adminService.getApplicantAuditLog(id);
  }

  @Post('applicants/:id/approve')
  @ApiOperation({ summary: 'Approve applicant and move to onboarding' })
  async approveApplicantDetail(
    @Param('id') id: string,
    @Body() dto: ApproveApplicantsDto,
  ) {
    return this.adminService.approveApplicantDetail(id, dto);
  }

  @Post('applicants/:id/reject')
  @ApiOperation({ summary: 'Reject applicant' })
  async rejectApplicantDetail(
    @Param('id') id: string,
    @Body() dto: RejectApplicantsDto,
  ) {
    return this.adminService.rejectApplicantDetail(id, dto);
  }

  @Post('applicants/:id/assign-mentor')
  @ApiOperation({ summary: 'Assign a mentor to an applicant' })
  async assignMentorToApplicant(
    @Param('id') id: string,
    @Body() dto: AssignApplicantMentorDto,
  ) {
    return this.adminService.assignMentorToApplicant(id, dto);
  }

  // ==========================================
  // ADMIN MENTOR DETAIL ROUTES
  // ==========================================
  @Get('mentors/:id/detail')
  @ApiOperation({ summary: 'Get full Mentor Detail page payload' })
  async getMentorFullDetail(@Param('id') id: string) {
    return this.adminService.getMentorFullDetailById(id);
  }

  @Get('mentors/:id/audit-log')
  @ApiOperation({ summary: 'Get full audit log for a specific mentor' })
  async getMentorAuditLog(@Param('id') id: string) {
    return this.adminService.getMentorAuditLog(id);
  }

  @Post('mentors/:id/message')
  @ApiOperation({ summary: 'Message a mentor from the Mentor Detail page' })
  async messageMentorDetail(
    @Param('id') id: string,
    @Body() dto: MessageMentorDetailDto,
  ) {
    return this.adminService.contactMentor(id, dto);
  }

  @Patch('mentors/:id/profile')
  @ApiOperation({ summary: 'Edit mentor profile, links/documents verification, and rating' })
  async editMentorDetail(
    @Param('id') id: string,
    @Body() dto: EditMentorDetailDto,
  ) {
    return this.adminService.editMentorDetail(id, dto);
  }

  @Post('mentors/:id/suspend')
  @ApiOperation({ summary: 'Suspend a mentor account' })
  async suspendMentorDetail(
    @Param('id') id: string,
    @Body() dto: SuspendMentorDetailDto,
  ) {
    return this.adminService.suspendMentorDetail(id, dto);
  }

  @Get('payments')
  @ApiOperation({
    summary: 'List all payments with optional search, status, cohort, and reconciliation filters',
  })
  async listPayments(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('cohortId') cohortId?: string,
    @Query('reconciliationStatus') reconciliationStatus?: string,
  ) {
    return this.adminService.listPayments({
      search,
      status,
      cohortId,
      reconciliationStatus,
    });
  }

  @Get('payments/:id/detail')
  @ApiOperation({ summary: 'Get full Payment Details page payload for an admin' })
  async getPaymentDetail(@Param('id') id: string) {
    return this.adminService.getPaymentDetailPage(id);
  }

  @Get('reports')
  @ApiOperation({ summary: 'Get Admin Reports page data, presets, history, and scheduled reports' })
  async getReportsPage() {
    return this.adminService.getReportsPageData();
  }

  @Post('reports/generate')
  @ApiOperation({ summary: 'Generate a preset report (Cohort Outcomes, Revenue, Mentor Activity, Employer Pipeline)' })
  async generatePresetReport(@Body() dto: GeneratePresetReportDto) {
    return this.adminService.generatePresetReport(dto);
  }

  @Post('reports/custom')
  @ApiOperation({ summary: 'Generate a custom report from Custom Report Builder' })
  async generateCustomReport(@Body() dto: CustomReportBuilderDto) {
    return this.adminService.generateCustomReport(dto);
  }

  @Post('reports/schedule')
  @ApiOperation({ summary: 'Schedule a preset or custom report' })
  async scheduleReport(@Body() dto: CreateScheduledReportDto) {
    return this.adminService.createScheduledReport(dto);
  }

  @Get('reports/:id/download')
  @ApiOperation({ summary: 'Download a generated report file' })
  async downloadReport(@Param('id') id: string, @Res() res: Response) {
    const file = await this.adminService.downloadReportFile(id);
    (res as any).setHeader('Content-Type', file.contentType);
    (res as any).setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName}"`,
    );
    return (res as any).send(file.content);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'Get Admin Notifications page metrics, compose options, templates, delivery health, and history' })
  async getNotificationsPage() {
    return this.adminService.getNotificationsPageData();
  }

  @Post('notifications/templates')
  @ApiOperation({ summary: 'Save a notification message template' })
  async saveNotificationTemplate(@Body() dto: SaveNotificationTemplateDto) {
    return this.adminService.saveNotificationTemplate(dto);
  }

  @Post('notifications/dispatch')
  @ApiOperation({ summary: 'Send or schedule a broadcast notification across selected channels' })
  async dispatchNotification(@Body() dto: DispatchNotificationDto) {
    return this.adminService.sendOrScheduleNotification(dto);
  }

  @Get('notifications/history/:id/download')
  @ApiOperation({ summary: 'Download a message history row as CSV' })
  async downloadBroadcastHistory(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const file = await this.adminService.downloadBroadcastHistoryCsv(id);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    return res.send(file.content);
  }

  // Platform Settings
  @Get('settings')
  async getPlatformSettings() {
    return this.adminService.getPlatformSettingsPage();
  }

  @Patch('settings')
  async updatePlatformSettings(@Body() dto: UpdatePlatformSettingsDto) {
    return this.adminService.updatePlatformSettings(dto);
  }

  @Get('settings/audit-logs/export')
  async exportAuditLogs(@Res() res: Response) {
    const file = await this.adminService.exportAuditLogsCsv();
    (res as any).setHeader('Content-Type', file.contentType);
    (res as any).setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName}"`,
    );
    return (res as any).send(file.content);
  }

  // User Details Page
  @Get('users/:id/details')
  async getUserDetails(@Param('id') id: string) {
    return this.adminService.getUserDetailsPage(id);
  }

  @Post('users/:id/action')
  async performUserAction(
    @Param('id') id: string,
    @Body() dto: UserAdminActionDto,
  ) {
    return this.adminService.performUserAction(id, dto);
  }

  // Cohort Details & Create Cohort Page
  @Post('cohorts/create-detailed')
  async createCohortWithDetails(@Body() dto: CreateCohortDetailsDto) {
    return this.adminService.createCohortWithDetails(dto);
  }

  @Get('cohorts/:id/details')
  async getCohortDetails(@Param('id') id: string) {
    return this.adminService.getCohortDetailsPage(id);
  }

  @Patch('cohorts/:id/details')
  async updateCohortDetails(
    @Param('id') id: string,
    @Body() dto: UpdateCohortDetailsDto,
  ) {
    return this.adminService.updateCohortDetails(id, dto);
  }

  @Post('cohorts/:id/close')
  async closeCohort(@Param('id') id: string) {
    return this.adminService.closeCohort(id);
  }

  @Post('cohorts/:id/announce')
  async sendCohortAnnouncement(
    @Param('id') id: string,
    @Body() dto: CohortAnnouncementDto,
  ) {
    return this.adminService.sendCohortAnnouncement(id, dto);
  }

  @Patch('cohorts/:id/fee')
  async updateCohortFee(
    @Param('id') id: string,
    @Body() dto: UpdateCohortFeeDto,
  ) {
    return this.adminService.updateCohortFee(id, dto);
  }

  // Pending Applicants ("Awaiting reviews") & Actions
  @Get('applicants/by-stage')
  async getApplicantsByStage(@Query('stage') stage?: string) {
    return this.adminService.listApplicantsByStage(stage);
  }

  @Post('applicants/:id/request-info')
  async requestApplicantMoreInfo(
    @Param('id') id: string,
    @Body() dto: RequestApplicantMoreInfoDto,
  ) {
    return this.adminService.requestApplicantMoreInformation(id, dto);
  }

  @Post('applicants/:id/review-decision')
  async decideApplicantReview(
    @Param('id') id: string,
    @Body() dto: ApplicantReviewDecisionDto,
  ) {
    return this.adminService.decideApplicantReview(id, dto);
  }

  // Mentor Invitation (Direct Registration Link)
  @Post('mentors/invite')
  async inviteMentor(@Body() dto: InviteMentorDto) {
    return this.adminService.inviteMentor(dto);
  }

  // Cohort Fee Update Flow (Replacing .env Pricing)
  @Get('cohorts/:id/pricing')
  async getCohortEffectivePricing(@Param('id') id: string) {
    return this.adminService.getEffectiveCohortPricing(id);
  }

  @Post('cohorts/:id/fee/review')
  async reviewCohortFee(
    @Param('id') id: string,
    @Body() dto: EditCohortFeePayloadDto,
  ) {
    return this.adminService.reviewCohortFeeUpdate(id, dto);
  }

  @Post('cohorts/:id/fee/confirm')
  async confirmCohortFee(
    @Param('id') id: string,
    @Body() dto: EditCohortFeePayloadDto,
  ) {
    return this.adminService.confirmCohortFeeUpdate(id, dto);
  }
}