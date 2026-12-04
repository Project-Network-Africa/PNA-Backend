import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class RequestApplicantMoreInfoDto {
  @ApiProperty({
    example: 'Please upload a clearer copy of your ID and share your GitHub/portfolio link.',
  })
  @IsString()
  @IsNotEmpty()
  message: string;
}

export class ApplicantReviewDecisionDto {
  @ApiProperty({ enum: ['approve', 'reject'], example: 'approve' })
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject';

  @ApiPropertyOptional({ example: 'Strong portfolio and clear motivation.' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class InviteMentorDto {
  @ApiProperty({ example: 'Amina Bello' })
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiProperty({ example: 'amina.bello@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Backend Architecture & Distributed Systems' })
  @IsString()
  @IsNotEmpty()
  areaOfExpertise: string;

  @ApiProperty({ example: 'cohort-uuid-here' })
  @IsString()
  @IsNotEmpty()
  cohortId: string;
}

export type FeeTargetAudience =
  | 'New applicants only'
  | 'Unsubmitted applications'
  | 'All unpaid applicants'
  | 'Future cohorts';

export class EditCohortFeePayloadDto {
  @ApiProperty({ example: 150000 })
  @IsNumber()
  @Min(0)
  newCohortFee: number;

  @ApiPropertyOptional({ example: 100000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  earlyBirdFee?: number;

  @ApiPropertyOptional({ example: '2026-12-20T23:59:59.000Z' })
  @IsOptional()
  @IsString()
  earlyBirdDeadline?: string;

  @ApiProperty({ example: 'NGN', default: 'NGN' })
  @IsString()
  @IsNotEmpty()
  currency: string;

  @ApiPropertyOptional({ example: 30000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  applicationDeposit?: number;

  @ApiPropertyOptional({ example: 'Full Payment' })
  @IsOptional()
  @IsString()
  instalmentPlan?: string;

  @ApiProperty({ example: '2026-12-05T00:00:00.000Z' })
  @IsString()
  @IsNotEmpty()
  effectiveDate: string;

  @ApiPropertyOptional({ example: '00:00 GMT', default: '00:00 GMT' })
  @IsOptional()
  @IsString()
  applyFrom?: string;

  @ApiProperty({
    enum: [
      'New applicants only',
      'Unsubmitted applications',
      'All unpaid applicants',
      'Future cohorts',
    ],
    example: 'New applicants only',
  })
  @IsIn([
    'New applicants only',
    'Unsubmitted applications',
    'All unpaid applicants',
    'Future cohorts',
  ])
  appliesTo: FeeTargetAudience;

  @ApiPropertyOptional({ example: 'Annual tuition alignment for upcoming cohort intake' })
  @IsOptional()
  @IsString()
  reasonForChange?: string;

  @ApiPropertyOptional({ example: 'Approved by operations lead' })
  @IsOptional()
  @IsString()
  internalAdminNote?: string;
}