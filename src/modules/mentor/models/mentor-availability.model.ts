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

@Entity('mentor_availability')
export class MentorAvailability extends BaseEntity {
  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'date' })
  availableDate: string;

  @Column({ type: 'time' })
  startTime: string;

  @Column({ type: 'time' })
  endTime: string;

  @Column({ type: 'text', default: 'WAT' })
  timezone: string;

  @Column({ type: 'boolean', nullable: true, default: false })
  isBooked: boolean | null;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;
}

@Injectable()
export class MentorAvailabilityModelAction extends AbstractModel<MentorAvailability> {
  constructor(
    @InjectRepository(MentorAvailability)
    repository: Repository<MentorAvailability>,
  ) {
    super(repository, MentorAvailability);
  }
}
