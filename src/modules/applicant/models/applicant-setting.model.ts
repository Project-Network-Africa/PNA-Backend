import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  Repository,
  type Relation,
} from 'typeorm';
import { TimestampedEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('applicant_settings')
export class ApplicantSetting extends TimestampedEntity {
  @Column({ type: 'uuid', unique: true })
  profileId: string;

  @Column({ type: 'boolean', nullable: true, default: true })
  emailMentorsFeedback: boolean | null;

  @Column({ type: 'boolean', nullable: true, default: true })
  emailDeadlines: boolean | null;

  @Column({ type: 'boolean', nullable: true, default: false })
  smsSessionReminder: boolean | null;

  @Column({ type: 'boolean', nullable: true, default: true })
  showProfileToEmployers: boolean | null;

  @Column({ type: 'boolean', nullable: true, default: true })
  allowAnalyticsCookies: boolean | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class ApplicantSettingModelAction extends AbstractModel<ApplicantSetting> {
  constructor(
    @InjectRepository(ApplicantSetting)
    repository: Repository<ApplicantSetting>,
  ) {
    super(repository, ApplicantSetting);
  }
}
