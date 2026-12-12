import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { EmailModule } from '../email/email.module.js';
import { AuthModule } from '../auth/auth.module.js';

import { adminEntities, adminModelActions } from './models/index.js';
import { cmsEntities, cmsModelActions } from '../cms/models/index.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([...adminEntities, ...cmsEntities]),
    EmailModule,
    AuthModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, ...adminModelActions, ...cmsModelActions],
  exports: [AdminService, ...adminModelActions, ...cmsModelActions],
})
export class AdminModule {}
