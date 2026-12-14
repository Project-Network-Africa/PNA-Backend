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
import { Project } from './project.model.js';

@Entity('project_deliverables')
export class ProjectDeliverable extends BaseEntity {
  @Column({ type: 'uuid' })
  projectId: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'boolean', nullable: true, default: false })
  isCompleted: boolean | null;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Relation<Project>;
}

@Injectable()
export class ProjectDeliverableModelAction extends AbstractModel<ProjectDeliverable> {
  constructor(
    @InjectRepository(ProjectDeliverable)
    repository: Repository<ProjectDeliverable>,
  ) {
    super(repository, ProjectDeliverable);
  }
}
