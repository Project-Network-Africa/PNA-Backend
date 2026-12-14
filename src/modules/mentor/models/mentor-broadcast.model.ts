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

@Entity('mentor_broadcasts')
export class MentorBroadcast extends BaseEntity {
  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'integer', default: 0 })
  recipientsCount: number;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;
}

@Injectable()
export class MentorBroadcastModelAction extends AbstractModel<MentorBroadcast> {
  constructor(
    @InjectRepository(MentorBroadcast) repository: Repository<MentorBroadcast>,
  ) {
    super(repository, MentorBroadcast);
  }
}
