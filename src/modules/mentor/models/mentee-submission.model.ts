import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Check,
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
import { Profile } from '../../auth/models/profile.model.js';
import { Mentor } from './mentor.model.js';
import { Project } from '../../applicant/models/project.model.js';

@Entity('mentee_submissions')
@Check(
  'mentee_submissions_status_check',
  `status IN ('Pending Review', 'Reviewed', 'Validated', 'Changes Requested')`,
)
export class MenteeSubmission {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'uuid' })
  menteeId: string;

  @Column({ type: 'uuid', nullable: true })
  projectId: string | null;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  submissionUrl: string | null;

  @Column({ type: 'text', default: 'Pending Review' })
  status: 'Pending Review' | 'Reviewed' | 'Validated' | 'Changes Requested';

  @Column({ type: 'text', nullable: true })
  reviewFeedback: string | null;

  @Column({ type: 'timestamptz', default: UTC_NOW })
  submittedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({
    type: 'timestamptz',
    nullable: true,
    default: () => "(timezone('utc', now()) + '3 days')",
  })
  dueAt: Date | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  reviewCriteria: any;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentee_id' })
  mentee: Relation<Profile>;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;

  @ManyToOne(() => Project, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'project_id' })
  project: Relation<Project> | null;
}

@Injectable()
export class MenteeSubmissionModelAction extends AbstractModel<MenteeSubmission> {
  constructor(
    @InjectRepository(MenteeSubmission)
    repository: Repository<MenteeSubmission>,
  ) {
    super(repository, MenteeSubmission);
  }
}
