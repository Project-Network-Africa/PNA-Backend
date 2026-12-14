import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Repository,
  type Relation,
} from 'typeorm';
import { UTC_NOW, numeric } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('applicant_progress_history')
@Index('applicant_progress_history_profile_idx', { synchronize: false }) // defined in the baseline migration
export class ApplicantProgressHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'numeric', precision: 5, scale: 2, transformer: numeric })
  oldPercentage: number;

  @Column({ type: 'numeric', precision: 5, scale: 2, transformer: numeric })
  newPercentage: number;

  @Column({ type: 'timestamptz', default: UTC_NOW })
  recordedAt: Date;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class ApplicantProgressHistoryModelAction extends AbstractModel<ApplicantProgressHistory> {
  constructor(
    @InjectRepository(ApplicantProgressHistory)
    repository: Repository<ApplicantProgressHistory>,
  ) {
    super(repository, ApplicantProgressHistory);
  }
}
