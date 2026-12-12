import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  Repository,
  type Relation,
} from 'typeorm';
import { BaseEntity, UTC_NOW, numeric } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Mentor } from '../../mentor/models/mentor.model.js';

@Entity('cohorts')
@Check('cohorts_status_check', `status IN ('Active', 'Upcoming', 'Completed')`)
export class Cohort extends BaseEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'date' })
  startDate: string;

  @Column({ type: 'date' })
  endDate: string;

  @Column({ type: 'timestamptz' })
  projectDeadline: Date;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    default: () => '45000.00',
  })
  feeAmount: number;

  @Column({ type: 'integer', default: 100 })
  maxCapacity: number;

  @Column({ type: 'text', default: 'Active' })
  status: 'Active' | 'Upcoming' | 'Completed';

  @Column({ type: 'text', nullable: true })
  programme: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  applicationDeadline: Date | null;

  @Column({ type: 'text', nullable: true })
  programmeLead: string | null;

  @Column({ type: 'uuid', nullable: true })
  leadMentorId: string | null;

  @Column({ type: 'text', default: 'Active Learning' })
  currentPhase: string;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  attendanceAveragePct: number;

  @Column({ type: 'integer', default: 0 })
  employerSponsoredProjectsCount: number;

  @Column({ type: 'timestamptz', nullable: true })
  nextMilestoneReviewDate: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  finalShowcaseDate: Date | null;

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

  @Column({ type: 'boolean', default: true })
  feeActive: boolean;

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

  @Column({ type: 'text', default: 'New applications only' })
  appliesTo: string;

  @Column({ type: 'timestamptz', nullable: true, default: UTC_NOW })
  effectiveSince: Date | null;

  @Column({ type: 'text', default: 'NGN' })
  currency: string;

  @Column({ type: 'text', default: '00:00 GMT' })
  applyFromTime: string;

  @Column({ type: 'boolean', default: false })
  defaultForFutureCohorts: boolean;

  @Column({ type: 'text', nullable: true })
  feeReason: string | null;

  @Column({ type: 'text', nullable: true })
  feeInternalNote: string | null;

  @ManyToOne(() => Mentor, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'lead_mentor_id' })
  leadMentor: Relation<Mentor> | null;
}

@Injectable()
export class CohortModelAction extends AbstractModel<Cohort> {
  constructor(@InjectRepository(Cohort) repository: Repository<Cohort>) {
    super(repository, Cohort);
  }
}
