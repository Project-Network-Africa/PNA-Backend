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

@Entity('admin_audit_logs')
@Check(
  'admin_audit_logs_action_type_check',
  `action_type IN ('APPLICATION_SUBMITTED', 'MENTOR_VERIFIED', 'ACCOUNT_APPROVED', 'PAYMENT_RECEIVED', 'TRACK_PUBLISHED', 'COHORT_CREATED', 'CONTENT_PUBLISHED')`,
)
export class AdminAuditLog extends BaseEntity {
  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({ type: 'text' })
  actorName: string;

  @Column({ type: 'text' })
  actionType:
    | 'APPLICATION_SUBMITTED'
    | 'MENTOR_VERIFIED'
    | 'ACCOUNT_APPROVED'
    | 'PAYMENT_RECEIVED'
    | 'TRACK_PUBLISHED'
    | 'COHORT_CREATED'
    | 'CONTENT_PUBLISHED';

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'jsonb', nullable: true, default: () => "'{}'" })
  metadata: any;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;
}

@Injectable()
export class AdminAuditLogModelAction extends AbstractModel<AdminAuditLog> {
  constructor(
    @InjectRepository(AdminAuditLog) repository: Repository<AdminAuditLog>,
  ) {
    super(repository, AdminAuditLog);
  }
}
