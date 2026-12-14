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
import { TimestampedEntity, numeric } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('applicant_balances')
export class ApplicantBalance extends TimestampedEntity {
  @Column({ type: 'uuid', unique: true })
  profileId: string;

  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  totalDue: number;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  amountPaid: number;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  outstandingBalance: number;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class ApplicantBalanceModelAction extends AbstractModel<ApplicantBalance> {
  constructor(
    @InjectRepository(ApplicantBalance)
    repository: Repository<ApplicantBalance>,
  ) {
    super(repository, ApplicantBalance);
  }
}
