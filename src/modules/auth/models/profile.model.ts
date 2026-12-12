import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  Repository,
  UpdateDateColumn,
} from 'typeorm';
import { UTC_NOW } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('profiles')
@Check(
  'profiles_role_check',
  `role IN ('Applicant', 'Mentor', 'Employer', 'Admin')`,
)
@Check(
  'profiles_status_check',
  `status IN ('Active', 'Suspended', 'Unavailable')`,
)
export class Profile {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ type: 'text' })
  firstName: string;

  @Column({ type: 'text' })
  lastName: string;

  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ type: 'text' })
  role: 'Applicant' | 'Mentor' | 'Employer' | 'Admin';

  @CreateDateColumn({ type: 'timestamptz', default: UTC_NOW })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', default: UTC_NOW })
  updatedAt: Date;

  @Column({ type: 'text', nullable: true })
  avatarUrl: string | null;

  @Column({ type: 'boolean', nullable: true, default: true })
  isActive: boolean | null;

  @Column({ type: 'text', default: 'Active' })
  status: 'Active' | 'Suspended' | 'Unavailable';

  @Column({ type: 'timestamptz', nullable: true, default: UTC_NOW })
  lastLoginAt: Date | null;

  @Column({ type: 'text', nullable: true })
  phoneNumber: string | null;

  @Column({ type: 'text', nullable: true })
  location: string | null;

  @Column({ type: 'boolean', default: true })
  emailVerified: boolean;

  @Column({ type: 'boolean', default: false })
  phoneVerified: boolean;

  @Column({ type: 'text', default: 'Applicant Form' })
  registrationSource: string;

  @Column({ type: 'timestamptz', nullable: true, default: UTC_NOW })
  lastPasswordChangeAt: Date | null;

  @Column({ type: 'integer', default: 1 })
  activeSessionsCount: number;

  @Column({ type: 'boolean', default: false })
  twoFactorEnabled: boolean;

  @Column({ type: 'text', nullable: true })
  twoFactorMethod: string | null;

  @Column({ type: 'text', default: 'Standard' })
  accessType: string;

  @Column({ type: 'text', array: true, default: () => 'ARRAY[]' })
  activeSecurityWarnings: string[];

  @Column({ type: 'text', default: 'Desktop Browser' })
  lastDevice: string;

  @Column({ type: 'text', nullable: true })
  adminNotes: string | null;
}

@Injectable()
export class ProfileModelAction extends AbstractModel<Profile> {
  constructor(@InjectRepository(Profile) repository: Repository<Profile>) {
    super(repository, Profile);
  }
}
