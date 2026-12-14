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
import { BaseEntity, numeric } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';
import { Employer } from '../../admin/models/employer.model.js';
import { Mentor } from '../../mentor/models/mentor.model.js';
import { Team } from './team.model.js';

@Entity('projects')
@Check(
  'projects_health_status_check',
  `health_status IN ('Healthy', 'At risk', 'Critical')`,
)
@Check(
  'projects_review_status_check',
  `review_status IN ('On track', 'At risk', 'Approve')`,
)
export class Project extends BaseEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'text', nullable: true })
  imageUrl: string | null;

  @Column({ type: 'uuid' })
  cohortId: string;

  @Column({ type: 'uuid', nullable: true })
  employerId: string | null;

  @Column({ type: 'uuid', nullable: true })
  mentorId: string | null;

  @Column({ type: 'uuid', nullable: true })
  teamId: string | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  progressPercentage: number;

  @Column({ type: 'timestamptz', nullable: true })
  deadline: Date | null;

  @Column({ type: 'text', default: 'On track' })
  reviewStatus: 'On track' | 'At risk' | 'Approve';

  @Column({ type: 'text', default: 'Healthy' })
  healthStatus: 'Healthy' | 'At risk' | 'Critical';

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column({ type: 'boolean', nullable: true })
  completedOnTime: boolean | null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'text', nullable: true })
  projectInstruction: string | null;

  @Column({ type: 'text', nullable: true })
  researchReport: string | null;

  @Column({ type: 'text', nullable: true })
  userFlow: string | null;

  @Column({ type: 'text', nullable: true })
  hifiPrototypeUrl: string | null;

  @Column({ type: 'text', nullable: true })
  testsAndDescriptions: string | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  successMetricsPct: number;

  @Column({ type: 'text', default: 'Usability Testing' })
  currentMilestone: string;

  @Column({ type: 'timestamptz', nullable: true })
  nextReviewAt: Date | null;

  @ManyToOne(() => Cohort, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort>;

  @ManyToOne(() => Employer, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'employer_id' })
  employer: Relation<Employer> | null;

  @ManyToOne(() => Mentor, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor> | null;

  @ManyToOne(() => Team, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'team_id' })
  team: Relation<Team> | null;
}

@Injectable()
export class ProjectModelAction extends AbstractModel<Project> {
  constructor(@InjectRepository(Project) repository: Repository<Project>) {
    super(repository, Project);
  }
}
