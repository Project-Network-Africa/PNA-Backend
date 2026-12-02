import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export type PresetReportType =
  | 'cohort_outcomes'
  | 'revenue'
  | 'mentor_activity'
  | 'employer_pipeline';

export class GeneratePresetReportDto {
  @ApiProperty({
    enum: ['cohort_outcomes', 'revenue', 'mentor_activity', 'employer_pipeline'],
    example: 'cohort_outcomes',
  })
  @IsIn(['cohort_outcomes', 'revenue', 'mentor_activity', 'employer_pipeline'])
  reportType: PresetReportType;

  @ApiPropertyOptional({ enum: ['CSV', 'XLSX', 'PDF', 'JSON'], default: 'CSV' })
  @IsOptional()
  @IsIn(['CSV', 'XLSX', 'PDF', 'JSON'])
  fileExtension?: 'CSV' | 'XLSX' | 'PDF' | 'JSON';
}

export class CreateScheduledReportDto {
  @ApiProperty({ example: 'Weekly Cohort Outcomes Report' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: 'cohort_outcomes',
    description:
      'cohort_outcomes | revenue | mentor_activity | employer_pipeline | custom',
  })
  @IsString()
  @IsNotEmpty()
  reportType: string;

  @ApiPropertyOptional({ enum: ['Daily', 'Weekly', 'Monthly'], default: 'Weekly' })
  @IsOptional()
  @IsIn(['Daily', 'Weekly', 'Monthly'])
  cadence?: 'Daily' | 'Weekly' | 'Monthly';

  @ApiPropertyOptional({ enum: ['CSV', 'XLSX', 'PDF', 'JSON'], default: 'CSV' })
  @IsOptional()
  @IsIn(['CSV', 'XLSX', 'PDF', 'JSON'])
  fileExtension?: 'CSV' | 'XLSX' | 'PDF' | 'JSON';

  @ApiProperty({
    type: [String],
    example: ['ceo@pnafrica.com', 'pna-report@googlegroups.com'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  recipients: string[];

  @ApiPropertyOptional({ example: '2026-12-07T09:00:00.000Z' })
  @IsOptional()
  @IsString()
  nextRunAt?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  filters?: Record<string, any>;
}

export class CustomReportBuilderDto {
  @ApiPropertyOptional({ example: 'Cohort Outcomes Custom Export' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({
    enum: ['cohorts', 'payments', 'mentors', 'employers', 'applications', 'projects'],
    example: 'cohorts',
  })
  @IsIn(['cohorts', 'payments', 'mentors', 'employers', 'applications', 'projects'])
  dataset: 'cohorts' | 'payments' | 'mentors' | 'employers' | 'applications' | 'projects';

  @ApiPropertyOptional({ example: { from: '2026-09-01', to: '2026-12-01' } })
  @IsOptional()
  @IsObject()
  dateRange?: { from?: string; to?: string };

  @ApiPropertyOptional({ example: 'cohort' })
  @IsOptional()
  @IsString()
  groupBy?: string;

  @ApiProperty({
    type: [String],
    example: ['completion', 'retention', 'placement'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  metrics: string[];

  @ApiProperty({ enum: ['CSV', 'XLSX', 'PDF', 'JSON'], example: 'CSV' })
  @IsIn(['CSV', 'XLSX', 'PDF', 'JSON'])
  fileExtension: 'CSV' | 'XLSX' | 'PDF' | 'JSON';

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  includeComparisonPeriod?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  includeCharts?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  emailWhenReady?: boolean;

  @ApiPropertyOptional({ example: 'ceo@pnafrica.com' })
  @IsOptional()
  @IsEmail()
  notifyEmail?: string;
}

export class SaveNotificationTemplateDto {
  @ApiProperty({ example: 'Cohort Town Hall Reminder' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'All users' })
  @IsString()
  @IsNotEmpty()
  audience: string;

  @ApiProperty({ example: 'pna_info' })
  @IsString()
  @IsNotEmpty()
  notificationType: string;

  @ApiProperty({ example: 'Upcoming PN Africa Town Hall' })
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty({ example: 'Join us this Friday at 4 PM WAT for updates.' })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiProperty({
    type: [String],
    enum: ['email', 'in-app', 'sms'],
    example: ['email', 'in-app'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsIn(['email', 'in-app', 'sms'], { each: true })
  channels: Array<'email' | 'in-app' | 'sms'>;
}

export class DispatchNotificationDto extends SaveNotificationTemplateDto {
  @ApiPropertyOptional({ example: 'All Cohorts' })
  @IsOptional()
  @IsString()
  cohortLabel?: string;

  @ApiPropertyOptional({
    description: 'If provided, schedules the broadcast instead of sending immediately',
    example: '2026-12-03T10:00:00.000Z',
  })
  @IsOptional()
  @IsString()
  scheduledFor?: string;
}