import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantController } from './applicant.controller.js';
import { ApplicantService } from './applicant.service.js';
import { TeamChatGateway } from './team-chat.gateway.js';
import { EmailModule } from '../email/email.module.js';

import { applicantEntities, applicantModelActions } from './models/index.js';

@Module({
  imports: [TypeOrmModule.forFeature(applicantEntities), EmailModule],
  controllers: [ApplicantController],
  providers: [ApplicantService, TeamChatGateway, ...applicantModelActions],
  exports: [ApplicantService, ...applicantModelActions],
})
export class ApplicantModule {}
