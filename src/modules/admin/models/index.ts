import {
  AdminAuditLog,
  AdminAuditLogModelAction,
} from './admin-audit-log.model.js';
import {
  AdminNotificationBroadcast,
  AdminNotificationBroadcastModelAction,
} from './admin-notification-broadcast.model.js';
import {
  AdminNotificationTemplate,
  AdminNotificationTemplateModelAction,
} from './admin-notification-template.model.js';
import { AdminReport, AdminReportModelAction } from './admin-report.model.js';
import {
  AdminScheduledReport,
  AdminScheduledReportModelAction,
} from './admin-scheduled-report.model.js';
import {
  CohortFeeHistory,
  CohortFeeHistoryModelAction,
} from './cohort-fee-history.model.js';
import {
  CohortFeeNotification,
  CohortFeeNotificationModelAction,
} from './cohort-fee-notification.model.js';
import { Employer, EmployerModelAction } from './employer.model.js';
import { EmployerJob, EmployerJobModelAction } from './employer-job.model.js';
import {
  PlatformSetting,
  PlatformSettingModelAction,
} from './platform-setting.model.js';
import {
  UserActivityLog,
  UserActivityLogModelAction,
} from './user-activity-log.model.js';

export const adminEntities = [
  AdminAuditLog,
  AdminNotificationBroadcast,
  AdminNotificationTemplate,
  AdminReport,
  AdminScheduledReport,
  CohortFeeHistory,
  CohortFeeNotification,
  Employer,
  EmployerJob,
  PlatformSetting,
  UserActivityLog,
];

export const adminModelActions = [
  AdminAuditLogModelAction,
  AdminNotificationBroadcastModelAction,
  AdminNotificationTemplateModelAction,
  AdminReportModelAction,
  AdminScheduledReportModelAction,
  CohortFeeHistoryModelAction,
  CohortFeeNotificationModelAction,
  EmployerModelAction,
  EmployerJobModelAction,
  PlatformSettingModelAction,
  UserActivityLogModelAction,
];
