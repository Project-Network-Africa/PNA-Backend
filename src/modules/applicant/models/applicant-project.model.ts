import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  Repository,
  Unique,
  type Relation,
} from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Profile } from '../../auth/models/profile.model.js';
import { Project } from './project.model.js';

@Entity('applicant_projects')
@Unique(['profileId', 'projectId'])
@Check(
  'applicant_projects_status_check',
  `status IN ('Not Started', 'In Progress', 'Completed')`,
)
export class ApplicantProject extends BaseEntity {
  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'uuid' })
  projectId: string;

  @Column({ type: 'text' })
  profession: string;

  @Column({ type: 'text', default: 'Not Started' })
  status: 'Not Started' | 'In Progress' | 'Completed';

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Relation<Project>;
}

@Injectable()
export class ApplicantProjectModelAction extends AbstractModel<ApplicantProject> {
  constructor(
    @InjectRepository(ApplicantProject)
    repository: Repository<ApplicantProject>,
  ) {
    super(repository, ApplicantProject);
  }
}
