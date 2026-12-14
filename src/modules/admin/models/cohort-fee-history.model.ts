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
import {
  TimestampedEntity,
  UTC_NOW,
  numeric,
} from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';

@Entity('cohort_fee_history')
export class CohortFeeHistory extends TimestampedEntity {
  @Column({ type: 'uuid' })
  cohortId: string;

  @Column({ type: 'timestamptz', default: UTC_NOW })
  effectiveDate: Date;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numeric })
  fee: number;

  @Column({ type: 'text', default: 'New applications only' })
  applicationPolicy: string;

  @Column({ type: 'text', default: 'Admin' })
  changedBy: string;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    nullable: true,
  })
  oldFee: number | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    nullable: true,
  })
  newFee: number | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    nullable: true,
  })
  earlyBirdFee: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  earlyBirdDeadline: Date | null;

  @Column({ type: 'text', default: 'NGN' })
  currency: string;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  applicationDeposit: number;

  @Column({ type: 'text', default: 'Full Payment' })
  instalmentPlan: string;

  @Column({ type: 'text', default: '00:00 GMT' })
  applyFromTime: string;

  @Column({ type: 'text', default: 'New applications only' })
  appliesTo: string;

  @Column({ type: 'text', nullable: true })
  reasonForChange: string | null;

  @Column({ type: 'text', nullable: true })
  internalAdminNote: string | null;

  @ManyToOne(() => Cohort, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort>;
}

@Injectable()
export class CohortFeeHistoryModelAction extends AbstractModel<CohortFeeHistory> {
  constructor(
    @InjectRepository(CohortFeeHistory)
    repository: Repository<CohortFeeHistory>,
  ) {
    super(repository, CohortFeeHistory);
  }
}
