import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MentorController } from './mentor.controller.js';
import { MentorService } from './mentor.service.js';

import { ApplicantModule } from '../applicant/applicant.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { mentorEntities, mentorModelActions } from './models/index.js';

@Module({
  imports: [
    TypeOrmModule.forFeature(mentorEntities),
    ApplicantModule,
    AuthModule,
  ],
  controllers: [MentorController],
  providers: [MentorService, ...mentorModelActions],
  exports: [MentorService, ...mentorModelActions],
})
export class MentorModule {}
