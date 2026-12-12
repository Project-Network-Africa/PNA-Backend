import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Check, Column, Entity, Repository } from 'typeorm';
import { BaseEntity, numeric } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('admin_notification_broadcasts')
@Check(
  'admin_notification_broadcasts_status_check',
  `status IN ('Sent', 'Scheduled', 'Partial', 'Failed')`,
)
export class AdminNotificationBroadcast extends BaseEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', default: 'All users' })
  audience: string;

  @Column({ type: 'text', default: 'All Cohorts' })
  cohortLabel: string;

  @Column({ type: 'text', default: 'general' })
  notificationType: string;

  @Column({ type: 'text' })
  subject: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'text', array: true, default: () => "ARRAY['in-app']" })
  channels: string[];

  @Column({ type: 'text', default: 'Sent' })
  status: 'Sent' | 'Scheduled' | 'Partial' | 'Failed';

  @Column({ type: 'timestamptz', nullable: true })
  scheduledFor: Date | null;

  @Column({ type: 'integer', default: 0 })
  totalRecipients: number;

  @Column({ type: 'integer', default: 0 })
  deliveredCount: number;

  @Column({ type: 'integer', default: 0 })
  failedCount: number;

  @Column({ type: 'integer', default: 0 })
  emailDeliveredCount: number;

  @Column({ type: 'integer', default: 0 })
  emailTotalCount: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  emailOpenedRatePct: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  emailFailedRatePct: number;

  @Column({ type: 'integer', default: 0 })
  bouncedEmailsCount: number;

  @Column({ type: 'integer', default: 0 })
  inAppDeliveredCount: number;

  @Column({ type: 'integer', default: 0 })
  inAppTotalCount: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  inAppReadRatePct: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  inAppFailedRatePct: number;

  @Column({ type: 'integer', default: 0 })
  smsDeliveredCount: number;

  @Column({ type: 'integer', default: 0 })
  smsTotalCount: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  smsReadRatePct: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  smsFailedRatePct: number;

  @Column({ type: 'integer', default: 0 })
  invalidPhonesCount: number;

  @Column({ type: 'text', default: 'Admin' })
  createdBy: string;
}

@Injectable()
export class AdminNotificationBroadcastModelAction extends AbstractModel<AdminNotificationBroadcast> {
  constructor(
    @InjectRepository(AdminNotificationBroadcast)
    repository: Repository<AdminNotificationBroadcast>,
  ) {
    super(repository, AdminNotificationBroadcast);
  }
}
