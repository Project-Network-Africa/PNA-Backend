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
import { Profile } from '../../auth/models/profile.model.js';

@Entity('cohort_fee_notifications')
@Check(
  'cohort_fee_notifications_status_check',
  `status IN ('Queued', 'Sent', 'Failed')`,
)
export class CohortFeeNotification extends BaseEntity {
  @Column({ type: 'uuid' })
  cohortId: string;

  @Column({ type: 'text', nullable: true })
  recipientEmail: string | null;

  @Column({ type: 'uuid', nullable: true })
  recipientProfileId: string | null;

  @Column({
    type: 'text',
    array: true,
    default: () => "ARRAY['email', 'in-app']",
  })
  channels: string[];

  @Column({ type: 'text' })
  subject: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'text', default: 'Queued' })
  status: 'Queued' | 'Sent' | 'Failed';

  @ManyToOne(() => Cohort, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort>;

  @ManyToOne(() => Profile, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'recipient_profile_id' })
  recipientProfile: Relation<Profile> | null;
}

@Injectable()
export class CohortFeeNotificationModelAction extends AbstractModel<CohortFeeNotification> {
  constructor(
    @InjectRepository(CohortFeeNotification)
    repository: Repository<CohortFeeNotification>,
  ) {
    super(repository, CohortFeeNotification);
  }
}
