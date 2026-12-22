import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';


export enum UserRole {
  APPLICANT = 'Applicant',
  MENTOR = 'Mentor',
  EMPLOYER = 'Employer',
  ADMIN = 'Admin',
}

export class AdminEmailLoginDto {
  @ApiProperty({
    description: 'Registered Admin email configured in ADMIN_EMAILS',
    example: 'ceo@pnafrica.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}

export class VerifyAdminLoginDto {
  @ApiProperty({ description: 'Verification token received in the admin email' })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class RegisterAcceptedUserDto {
  @ApiProperty({
    description: 'Email address used in your accepted Applicant or Mentor application',
    example: 'jane.doe@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Password to use across the PN Africa platform',
    minLength: 8,
    example: 'StrongPass@2026',
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({
    description: 'Confirm password (must match password)',
    minLength: 8,
    example: 'StrongPass@2026',
  })
  @IsString()
  @MinLength(8)
  confirmPassword: string;
}

export class LoginDto {
  @ApiProperty({ example: 'jane.doe@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'StrongPass@2026' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class RequestPasswordResetDto {
  @ApiProperty({
    description: 'Registered Applicant or Mentor email address',
    example: 'jane.doe@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}

export class ConfirmPasswordResetDto {
  @ApiProperty({
    description: 'Verification token from the password reset email link',
  })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({
    description: 'Registered Applicant or Mentor email address',
    example: 'jane.doe@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'New password (minimum 8 characters)',
    minLength: 8,
    example: 'NewStrongPass@2026',
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({
    description: 'Confirm new password (must match password)',
    minLength: 8,
    example: 'NewStrongPass@2026',
  })
  @IsString()
  @MinLength(8)
  confirmPassword: string;
}

export const MENTOR_EXPERTISE = [
  'UI UX / Product Design',
  'Software Development',
  'Project Management',
  'Product Management',
  'Other',
];

/** The "Apply to Mentor" form, in the order of the design. */
export class SubmitMentorApplicationDto {
  @ApiProperty({ example: 'Ada Okafor', description: 'Full Name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: 'ada.okafor@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '+2348012345678', description: 'WhatsApp number with country code' })
  @Matches(/^\+[\d\s()-]{8,20}$/, { message: 'whatsappNumber must start with a country code, e.g. +234' })
  whatsappNumber: string;

  @ApiProperty({ example: 'IT Project Manager / Nakol Pro', description: 'Current role and company / organization' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  currentRole: string;

  @ApiProperty({ example: 8, minimum: 2, description: 'PN Africa requires at least 2 years' })
  @IsInt()
  @Min(2)
  @Max(60)
  yearsOfExperience: number;

  @ApiProperty({ enum: MENTOR_EXPERTISE })
  @IsIn(MENTOR_EXPERTISE)
  expertise: string;

  @ApiProperty({ example: 'Led a payments redesign that cut failed checkouts by 30%.', description: 'A product or project you led: problem, role, outcome' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  projectImpact: string;

  @ApiPropertyOptional({ example: 'Mentored two junior designers for a year.', description: 'Previous mentoring experience, if any' })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  mentoringExperience?: string;

  @ApiProperty({ example: 'I want to help African talent get hired.', description: 'Motivation for volunteering' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  motivation: string;

  @ApiProperty({ example: 3, minimum: 2, description: 'Hours per week; PN Africa requires 2-3' })
  @IsInt()
  @Min(2)
  @Max(40)
  weeklyAvailabilityHours: number;

  @ApiProperty({ example: 'GMT+1/Lagos, comfortable across timezones', description: 'Timezone, and comfort meeting across timezones' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  timezone: string;

  @ApiProperty({ example: '6 months', description: 'How long they can mentor (at least one 8-week cohort)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  availabilityDuration: string;

  @ApiProperty({ example: true, description: 'true = "Yes, I am comfortable with this", false = "I need to understand this better"' })
  @IsBoolean()
  comfortableValidating: boolean;

  @ApiProperty({ example: true, description: 'Has read about the PN Africa model' })
  @IsBoolean()
  understandsModel: boolean;

  @ApiPropertyOptional({ example: 'I also speak French.', description: 'Anything else' })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  additionalInfo?: string;

  @ApiProperty({ example: true, description: 'true = "Yes, I am ready", false = "No, not at this time"' })
  @IsBoolean()
  readyForResponsibility: boolean;

  @ApiProperty({ example: 'https://linkedin.com/in/ada-okafor', description: 'LinkedIn or portfolio URL' })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(500)
  linkedinOrPortfolioUrl: string;

  @ApiProperty({ example: true, description: 'Privacy Policy and Terms of Service checkbox' })
  @Equals(true, { message: 'You must agree to the Privacy Policy and Terms of Service' })
  agreedToTerms: boolean;
}