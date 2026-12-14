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
  Unique,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { UTC_NOW } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Mentor } from './mentor.model.js';

@Entity('mentor_weekly_hours')
@Check(
  'mentor_weekly_hours_check',
  '((NOT enabled) OR ((start_time IS NOT NULL) AND (end_time IS NOT NULL) AND (start_time < end_time)))',
)
@Check(
  'mentor_weekly_hours_day_of_week_check',
  '((day_of_week >= 1) AND (day_of_week <= 7))',
)
@Unique(['mentorId', 'dayOfWeek'])
export class MentorWeeklyHour {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'smallint' })
  dayOfWeek: number;

  @Column({ type: 'time', nullable: true })
  startTime: string | null;

  @Column({ type: 'time', nullable: true })
  endTime: string | null;

  @Column({ type: 'boolean', default: false })
  enabled: boolean;

  @UpdateDateColumn({ type: 'timestamptz', default: UTC_NOW })
  updatedAt: Date;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;
}

@Injectable()
export class MentorWeeklyHourModelAction extends AbstractModel<MentorWeeklyHour> {
  constructor(
    @InjectRepository(MentorWeeklyHour)
    repository: Repository<MentorWeeklyHour>,
  ) {
    super(repository, MentorWeeklyHour);
  }
}
