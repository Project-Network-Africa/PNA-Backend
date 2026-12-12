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
import { Mentor } from './mentor.model.js';

@Entity('mentor_activities')
@Check(
  'mentor_activities_activity_type_check',
  `activity_type IN ('Meeting', 'Review', 'Feedback', 'Validation', 'Broadcast')`,
)
export class MentorActivity extends BaseEntity {
  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'text' })
  activityTitle: string;

  @Column({ type: 'text' })
  activityType: 'Meeting' | 'Review' | 'Feedback' | 'Validation' | 'Broadcast';

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;
}

@Injectable()
export class MentorActivityModelAction extends AbstractModel<MentorActivity> {
  constructor(
    @InjectRepository(MentorActivity) repository: Repository<MentorActivity>,
  ) {
    super(repository, MentorActivity);
  }
}
