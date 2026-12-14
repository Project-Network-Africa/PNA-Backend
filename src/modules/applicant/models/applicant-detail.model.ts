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
import { Cohort } from '../../application/models/cohort.model.js';
import { Mentor } from '../../mentor/models/mentor.model.js';
import { Profile } from '../../auth/models/profile.model.js';
import { Project } from './project.model.js';
import { Team } from './team.model.js';

@Entity('applicant_details')
@Check(
  'applicant_details_stage_check',
  `stage IN ('Applied', 'Awaiting reviews', 'Interview', 'Cohort Match', 'Onboarding', 'Active')`,
)
export class ApplicantDetail extends BaseEntity {
  @Column({ type: 'uuid', unique: true })
  profileId: string;

  @Column({ type: 'text' })
  profession: string;

  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({ type: 'uuid', nullable: true })
  mentorId: string | null;

  @Column({ type: 'uuid', nullable: true })
  teamId: string | null;

  @Column({ type: 'uuid', nullable: true })
  projectId: string | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    nullable: true,
    default: () => '0.00',
  })
  completionPercentage: number | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    nullable: true,
    default: () => '0.00',
  })
  teamCompletionPercentage: number | null;

  @Column({ type: 'text' })
  stage:
    | 'Applied'
    | 'Awaiting reviews'
    | 'Interview'
    | 'Cohort Match'
    | 'Onboarding'
    | 'Active';

  @Column({ type: 'timestamptz', nullable: true, default: UTC_NOW })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  interviewAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cohortMatchAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  onboardingAt: Date | null;

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  @Column({ type: 'text', array: true, nullable: true })
  skills: string[] | null;

  @Column({ type: 'text', nullable: true })
  portfolioLink: string | null;

  @Column({ type: 'text', nullable: true })
  resumeUrl: string | null;

  @Column({ type: 'text', nullable: true })
  linkedinLink: string | null;

  @Column({ type: 'text', nullable: true })
  phoneNumber: string | null;

  @Column({ type: 'text', nullable: true })
  location: string | null;

  @Column({ type: 'integer', default: 0 })
  mentorshipCreditsMonths: number;

  @Column({ type: 'text', nullable: true })
  profilePictureUrl: string | null;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;

  @ManyToOne(() => Mentor, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor> | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;

  @ManyToOne(() => Project, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'project_id' })
  project: Relation<Project> | null;

  @ManyToOne(() => Team, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'team_id' })
  team: Relation<Team> | null;
}

@Injectable()
export class ApplicantDetailModelAction extends AbstractModel<ApplicantDetail> {
  constructor(
    @InjectRepository(ApplicantDetail) repository: Repository<ApplicantDetail>,
  ) {
    super(repository, ApplicantDetail);
  }
}
