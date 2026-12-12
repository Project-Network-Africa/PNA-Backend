import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { EmailModule } from '../email/email.module.js';
import { JwtStrategy } from './jwt.strategy.js';

import { authEntities, authModelActions } from './models/index.js';

@Module({
  imports: [
    TypeOrmModule.forFeature(authEntities),
    EmailModule, // Provides EmailService
    JwtModule.register({}), // AuthService passes JWT_SECRET itself: no default, so a missing secret fails
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, ...authModelActions],
  exports: [AuthService, ...authModelActions],
})
export class AuthModule {}
