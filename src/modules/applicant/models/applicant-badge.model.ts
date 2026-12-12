import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Repository,
  type Relation,
} from 'typeorm';
import { UTC_NOW } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('applicant_badges')
export class ApplicantBadge {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({ type: 'text' })
  badgeName: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text', nullable: true })
  iconUrl: string | null;

  @Column({ type: 'timestamptz', default: UTC_NOW })
  earnedAt: Date;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class ApplicantBadgeModelAction extends AbstractModel<ApplicantBadge> {
  constructor(
    @InjectRepository(ApplicantBadge) repository: Repository<ApplicantBadge>,
  ) {
    super(repository, ApplicantBadge);
  }
}
