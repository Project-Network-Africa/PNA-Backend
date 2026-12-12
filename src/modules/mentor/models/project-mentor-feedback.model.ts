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
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Mentor } from './mentor.model.js';
import { Project } from '../../applicant/models/project.model.js';
import { Team } from '../../applicant/models/team.model.js';

@Entity('project_mentor_feedback')
export class ProjectMentorFeedback extends BaseEntity {
  @Column({ type: 'uuid' })
  projectId: string;

  @Column({ type: 'uuid' })
  teamId: string;

  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'text' })
  message: string;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Relation<Project>;

  @ManyToOne(() => Team, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'team_id' })
  team: Relation<Team>;
}

@Injectable()
export class ProjectMentorFeedbackModelAction extends AbstractModel<ProjectMentorFeedback> {
  constructor(
    @InjectRepository(ProjectMentorFeedback)
    repository: Repository<ProjectMentorFeedback>,
  ) {
    super(repository, ProjectMentorFeedback);
  }
}
