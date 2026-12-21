import {
  Body,
  Controller,
  BadRequestException,
  Get,
  Req,
  Param,
  Post,
  HttpCode,
  Put,
  Query,
  UseGuards,
  UseInterceptors,
  ParseFilePipe,
  Headers as NestHeaders,
  UploadedFile,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminGuard } from '../auth/guards/admin.guard.js';
import { ApplicationService } from './application.service.js';
import type{ UploadedResumeFile } from './application.service.js';
import Multer from 'multer';
import {
  PersonalInfoStageDto,
  ProgramSelectionStageDto,
  ExperiencePortfolioStageDto,
  InitializePaymentDto,
  VerifyPaymentDto,
  AdmissionReviewDto,
} from './dto/application.dto.js';

@ApiTags('Applicant Application Form')
@Controller('applications')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Post('upload-profile-picture')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload applicant profile picture during Stage 1' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        email: { type: 'string', example: 'applicant@example.com' },
        applicationId: { type: 'string', example: 'uuid-here' },
      },
      required: ['file'],
    },
  })
  async uploadProfilePicture(
    @UploadedFile() file: Express.Multer.File,
    @Body('email') bodyEmail?: string,
    @Body('applicationId') bodyApplicationId?: string,
    @Query('email') queryEmail?: string,
    @Query('applicationId') queryApplicationId?: string,
  ) {
    return this.applicationService.uploadProfilePicture(
      file,
      bodyEmail || queryEmail,
      bodyApplicationId || queryApplicationId,
    );
  }


  // STAGE 1: Personal Information
  @Post('stage-1-personal')
  @ApiOperation({ summary: 'Stage 1: Save personal info (Supports Save & Exit or Continue)' })
  async savePersonalInfo(
    @Body() dto: PersonalInfoStageDto,
    @Body('applicationId') applicationId?: string,
    @Body('app') app?: Record<string, any>,
  ) {
    return this.applicationService.savePersonalInfo(dto, applicationId);
  }

  // STAGE 2: Tracks & Cohorts ONLY (No payment here)
  @Get('stage-2-options')
  @ApiOperation({ summary: 'Stage 2: Get available tracks and cohorts from Supabase' })
  async getStage2Options() {
    return this.applicationService.getStage2Options();
  }

  @Put(':id/stage-2-program')
  @ApiOperation({ summary: 'Stage 2: Save selected track and cohort' })
  async saveProgramSelection(
    @Param('id') applicationId: string,
    @Body() dto: ProgramSelectionStageDto,
  ) {
    return this.applicationService.saveProgramSelection(applicationId, dto);
  }

  // STAGE 3: Experience & Portfolio with actual CV File Upload (multipart/form-data)
  @Put(':id/stage-3-experience')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Stage 3: Upload CV file and save experience, portfolio, and whyJoin' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['experienceLevel', 'whyJoin', 'resume'],
      properties: {
        experienceLevel: { type: 'string', enum: ['Beginner', 'Some Experience', 'Experienced'] },
        portfolioLink: { type: 'string' },
        linkedinLink: { type: 'string' },
        whyJoin: { type: 'string' },
        resume: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('resume'))
  async saveExperiencePortfolio(
    @Param('id') applicationId: string,
    @Body() dto: ExperiencePortfolioStageDto,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB max
          new FileTypeValidator({
            fileType: /(pdf|msword|vnd.openxmlformats-officedocument.wordprocessingml.document)/,
          }),
        ],
        fileIsRequired: false,
      }),
    )
    resume?: UploadedResumeFile,
  ) {
    return this.applicationService.saveExperiencePortfolio(applicationId, dto, resume);
  }

  // STAGE 4: Review & Payment (Paystack & Nestuge)
  @Get(':id/stage-4-summary')
  @ApiOperation({
    summary: 'Stage 4: Get application review summary, cohort fee, and payment methods (Paystack & Nestuge)',
  })
  async getStage4Summary(@Param('id') applicationId: string) {
    return this.applicationService.getStage4ReviewSummary(applicationId);
  }

  @Post(':id/stage-4-initialize-payment')
  @ApiOperation({ summary: 'Stage 4A: Initialize Paystack or Nestuge checkout link' })
  async initializeStage4Payment(
    @Param('id') applicationId: string,
    @Body() dto: InitializePaymentDto,
  ) {
    return this.applicationService.initializeStage4Payment(applicationId, dto);
  }

  @Post('webhooks/nestuge')
  @HttpCode(200)
  async nestugeWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @NestHeaders('x-nestuge-signature') signature: string,
    @Body() body: any,
  ) {
    if (!req.rawBody) {
      throw new BadRequestException('Raw request body is required for signature verification');
    }
    return this.applicationService.handleNestugeWebhook(req.rawBody, signature, body);
  }

  @Post(':id/stage-4-verify-submit')
  @ApiOperation({
    summary: 'Stage 4B: Verify Paystack/Nestuge payment, generate #PNA reference code, and send emails',
  })
  async verifyAndSubmitApplication(
    @Param('id') applicationId: string,
    @Body() dto: VerifyPaymentDto,
  ) {
    return this.applicationService.verifyAndSubmitApplication(applicationId, dto);
  }

  // ADMISSIONS TEAM REVIEW
  @Post('admin/review')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminGuard)
  @ApiOperation({ summary: 'Admissions Team: Accept/Reject application and send portal creation link' })
  async reviewAdmission(@Body() dto: AdmissionReviewDto) {
    return this.applicationService.reviewAdmission(dto);
  }

  @Get('status')
  @ApiOperation({ summary: 'Check application open/closed window and current early-bird or normal pricing' })
  async getStatus() {
    return this.applicationService.getApplicationConfigStatus();
  }
}