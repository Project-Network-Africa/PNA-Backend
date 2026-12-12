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
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';
import { Employer } from './employer.model.js';

@Entity('employer_jobs')
@Check('employer_jobs_status_check', `status IN ('Active', 'Closed')`)
export class EmployerJob extends BaseEntity {
  @Column({ type: 'uuid' })
  employerId: string;

  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', default: 'Active' })
  status: 'Active' | 'Closed';

  @Column({ type: 'integer', default: 0 })
  candidatesUnderReview: number;

  @Column({ type: 'integer', default: 0 })
  successfulPlacements: number;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;

  @ManyToOne(() => Employer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employer_id' })
  employer: Relation<Employer>;
}

@Injectable()
export class EmployerJobModelAction extends AbstractModel<EmployerJob> {
  constructor(
    @InjectRepository(EmployerJob) repository: Repository<EmployerJob>,
  ) {
    super(repository, EmployerJob);
  }
}
