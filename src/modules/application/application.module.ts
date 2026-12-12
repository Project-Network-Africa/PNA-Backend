import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationController } from './application.controller.js';
import { ApplicationService } from './application.service.js';
import { EmailModule } from '../email/email.module.js';
import { AuthModule } from '../auth/auth.module.js';

import {
  applicationEntities,
  applicationModelActions,
} from './models/index.js';

@Module({
  imports: [
    TypeOrmModule.forFeature(applicationEntities),
    EmailModule,
    AuthModule,
  ],
  controllers: [ApplicationController],
  providers: [ApplicationService, ...applicationModelActions],
  exports: [ApplicationService, ...applicationModelActions],
})
export class ApplicationModule {}
