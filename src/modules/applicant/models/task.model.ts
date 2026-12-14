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
import { Team } from './team.model.js';

@Entity('tasks')
@Check(
  'tasks_status_check',
  `status IN ('Pending', 'In Progress', 'Completed')`,
)
export class Task extends BaseEntity {
  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'uuid' })
  teamId: string;

  @Column({ type: 'timestamptz' })
  deadline: Date;

  @Column({ type: 'text', nullable: true, default: 'Pending' })
  status: 'Pending' | 'In Progress' | 'Completed' | null;

  @ManyToOne(() => Team, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'team_id' })
  team: Relation<Team>;
}

@Injectable()
export class TaskModelAction extends AbstractModel<Task> {
  constructor(@InjectRepository(Task) repository: Repository<Task>) {
    super(repository, Task);
  }
}
