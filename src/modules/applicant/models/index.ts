import {
  ApplicantBadge,
  ApplicantBadgeModelAction,
} from './applicant-badge.model.js';
import {
  ApplicantBalance,
  ApplicantBalanceModelAction,
} from './applicant-balance.model.js';
import {
  ApplicantCertificate,
  ApplicantCertificateModelAction,
} from './applicant-certificate.model.js';
import {
  ApplicantDetail,
  ApplicantDetailModelAction,
} from './applicant-detail.model.js';
import {
  ApplicantProgressHistory,
  ApplicantProgressHistoryModelAction,
} from './applicant-progress-history.model.js';
import {
  ApplicantProject,
  ApplicantProjectModelAction,
} from './applicant-project.model.js';
import {
  ApplicantSetting,
  ApplicantSettingModelAction,
} from './applicant-setting.model.js';
import {
  CohortCalendarEvent,
  CohortCalendarEventModelAction,
} from './cohort-calendar-event.model.js';
import {
  CurriculumModule,
  CurriculumModuleModelAction,
} from './curriculum-module.model.js';
import {
  LearningResource,
  LearningResourceModelAction,
} from './learning-resource.model.js';
import { Message, MessageModelAction } from './message.model.js';
import { Notification, NotificationModelAction } from './notification.model.js';
import {
  OnboardingChecklist,
  OnboardingChecklistModelAction,
} from './onboarding-checklist.model.js';
import { Payment, PaymentModelAction } from './payment.model.js';
import { Project, ProjectModelAction } from './project.model.js';
import {
  ProjectDeliverable,
  ProjectDeliverableModelAction,
} from './project-deliverable.model.js';
import { Referral, ReferralModelAction } from './referral.model.js';
import { SupportFaq, SupportFaqModelAction } from './support-faq.model.js';
import {
  SupportTicket,
  SupportTicketModelAction,
} from './support-ticket.model.js';
import { Task, TaskModelAction } from './task.model.js';
import { Team, TeamModelAction } from './team.model.js';
import { TeamFile, TeamFileModelAction } from './team-file.model.js';

export const applicantEntities = [
  ApplicantBadge,
  ApplicantBalance,
  ApplicantCertificate,
  ApplicantDetail,
  ApplicantProgressHistory,
  ApplicantProject,
  ApplicantSetting,
  CohortCalendarEvent,
  CurriculumModule,
  LearningResource,
  Message,
  Notification,
  OnboardingChecklist,
  Payment,
  Project,
  ProjectDeliverable,
  Referral,
  SupportFaq,
  SupportTicket,
  Task,
  Team,
  TeamFile,
];

export const applicantModelActions = [
  ApplicantBadgeModelAction,
  ApplicantBalanceModelAction,
  ApplicantCertificateModelAction,
  ApplicantDetailModelAction,
  ApplicantProgressHistoryModelAction,
  ApplicantProjectModelAction,
  ApplicantSettingModelAction,
  CohortCalendarEventModelAction,
  CurriculumModuleModelAction,
  LearningResourceModelAction,
  MessageModelAction,
  NotificationModelAction,
  OnboardingChecklistModelAction,
  PaymentModelAction,
  ProjectModelAction,
  ProjectDeliverableModelAction,
  ReferralModelAction,
  SupportFaqModelAction,
  SupportTicketModelAction,
  TaskModelAction,
  TeamModelAction,
  TeamFileModelAction,
];
