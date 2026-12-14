import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSource } from './database/data-source.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ApplicantModule } from './modules/applicant/applicant.module.js';
import { EmailModule } from './modules/email/email.module.js';
import { MentorModule } from './modules/mentor/mentor.module.js';
import { ApplicationModule } from './modules/application/application.module.js';
import { AdminModule } from './modules/admin/admin.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => dataSource.options,
      dataSourceFactory: async () => dataSource, // same instance the migration CLI uses
    }),
    ApplicantModule,
    AuthModule,
    EmailModule,
    MentorModule,
    ApplicationModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
