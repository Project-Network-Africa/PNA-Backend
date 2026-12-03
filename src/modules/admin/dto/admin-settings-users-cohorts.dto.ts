import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class UpdatePlatformSettingsDto {
  @ApiPropertyOptional({
    enum: ['General', 'User & Access', 'Programmes', 'Payments', 'Messaging', 'Security'],
  })
  @IsOptional()
  @IsIn(['General', 'User & Access', 'Programmes', 'Payments', 'Messaging', 'Security'])
  activeSection?:
    | 'General'
    | 'User & Access'
    | 'Programmes'
    | 'Payments'
    | 'Messaging'
    | 'Security';

  @ApiPropertyOptional({ example: 'PN Africa' })
  @IsOptional()
  @IsString()
  platformName?: string;

  @ApiPropertyOptional({ example: '#0F172A' })
  @IsOptional()
  @IsString()
  primaryBrandColor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  manualBankTransferEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  paymentMethodsConnected?: boolean;

  @ApiPropertyOptional({ example: 'Live' })
  @IsOptional()
  @IsString()
  paymentMode?: string;

  @ApiPropertyOptional({ example: 'Manual Admin Approval' })
  @IsOptional()
  @IsString()
  refundApprovalMode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  automaticPaymentReceipts?: boolean;

  @ApiPropertyOptional({ example: 8 })
  @IsOptional()
  @IsInt()
  @Min(0)
  emailTemplatesCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  applicationRemindersEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  mentorRemindersEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  employerUpdatesEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  smsDeliveryEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  twoFactorRequiredForAdmins?: boolean;

  @ApiPropertyOptional({ example: 60 })
  @IsOptional()
  @IsInt()
  @Min(1)
  sessionTimeoutMinutes?: number;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @IsInt()
  @Min(1)
  auditLogRetentionMonths?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  maintenanceModeEnabled?: boolean;
}

export class UserAdminActionDto {
  @ApiProperty({
    enum: ['reset_password', 'change_role', 'suspend_account', 'activate_account', 'update_notes'],
  })
  @IsIn([
    'reset_password',
    'change_role',
    'suspend_account',
    'activate_account',
    'update_notes',
  ])
  action:
    | 'reset_password'
    | 'change_role'
    | 'suspend_account'
    | 'activate_account'
    | 'update_notes';

  @ApiPropertyOptional({ enum: ['Applicant', 'Mentor', 'Employer', 'Admin'] })
  @IsOptional()
  @IsIn(['Applicant', 'Mentor', 'Employer', 'Admin'])
  role?: 'Applicant' | 'Mentor' | 'Employer' | 'Admin';

  @ApiPropertyOptional({ example: 'Verified mentor profile after onboarding call.' })
  @IsOptional()
  @IsString()
  adminNotes?: string;
}

export class CreateCohortDetailsDto {
  @ApiProperty({ example: 'Cohort 6 - Product Design' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Product Design' })
  @IsString()
  @IsNotEmpty()
  programme: string;

  @ApiProperty({ example: '2026-06-02' })
  @IsString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ example: '2026-08-25' })
  @IsString()
  @IsNotEmpty()
  endDate: string;

  @ApiPropertyOptional({ example: '2026-05-25T23:59:59.000Z' })
  @IsOptional()
  @IsString()
  applicationDeadline?: string;

  @ApiProperty({ example: 120 })
  @IsInt()
  @Min(1)
  maxCapacity: number;

  @ApiPropertyOptional({ example: 'mentor-uuid-here' })
  @IsOptional()
  @IsString()
  leadMentorId?: string;

  @ApiPropertyOptional({ example: 'Tunde Adeyemi' })
  @IsOptional()
  @IsString()
  programmeLead?: string;

  @ApiPropertyOptional({ enum: ['Active', 'Upcoming', 'Completed', 'Draft'], default: 'Active' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ example: 45000 })
  @IsOptional()
  @IsNumber()
  feeAmount?: number;
}

export class UpdateCohortDetailsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  programmeLead?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currentPhase?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  applicationDeadline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  nextMilestoneReviewDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  finalShowcaseDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateCohortFeeDto {
  @ApiProperty({ example: 50000 })
  @IsNumber()
  @Min(0)
  feeAmount: number;

  @ApiPropertyOptional({ example: 35000 })
  @IsOptional()
  @IsNumber()
  earlyBirdFee?: number;

  @ApiPropertyOptional({ example: '2026-05-15T23:59:59.000Z' })
  @IsOptional()
  @IsString()
  earlyBirdDeadline?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  feeActive?: boolean;

  @ApiPropertyOptional({ example: 15000 })
  @IsOptional()
  @IsNumber()
  applicationDeposit?: number;

  @ApiPropertyOptional({ example: '2 Instalments (50% / 50%)' })
  @IsOptional()
  @IsString()
  instalmentPlan?: string;

  @ApiPropertyOptional({ example: 'New applications only' })
  @IsOptional()
  @IsString()
  appliesTo?: string;
}

export class CohortAnnouncementDto {
  @ApiProperty({ example: 'Milestone 2 Review Reminder' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'Please submit your milestone deliverables before Friday.' })
  @IsString()
  @IsNotEmpty()
  message: string;
}