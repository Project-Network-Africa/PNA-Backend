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
import { Cohort } from '../../application/models/cohort.model.js';

@Entity('cohort_calendar_events')
@Check(
  'cohort_calendar_events_event_type_check',
  `event_type IN ('Event', 'Session', 'Deadline', 'Payment')`,
)
export class CohortCalendarEvent extends BaseEntity {
  @Column({ type: 'uuid' })
  cohortId: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  eventType: 'Event' | 'Session' | 'Deadline' | 'Payment';

  @Column({ type: 'timestamptz' })
  eventDate: Date;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ManyToOne(() => Cohort, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort>;
}

@Injectable()
export class CohortCalendarEventModelAction extends AbstractModel<CohortCalendarEvent> {
  constructor(
    @InjectRepository(CohortCalendarEvent)
    repository: Repository<CohortCalendarEvent>,
  ) {
    super(repository, CohortCalendarEvent);
  }
}
