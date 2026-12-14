import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Column,
  Entity,
  PrimaryColumn,
  Repository,
  UpdateDateColumn,
} from 'typeorm';
import { UTC_NOW } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('platform_settings')
export class PlatformSetting {
  @PrimaryColumn({ type: 'text', default: 'default' })
  id: string;

  @Column({ type: 'text', default: 'General' })
  activeSection: string;

  @Column({ type: 'text', default: 'PN Africa' })
  platformName: string;

  @Column({ type: 'text', default: '#0F172A' })
  primaryBrandColor: string;

  @Column({ type: 'boolean', default: true })
  manualBankTransferEnabled: boolean;

  @Column({ type: 'boolean', default: true })
  paymentMethodsConnected: boolean;

  @Column({ type: 'text', default: 'Live' })
  paymentMode: string;

  @Column({ type: 'text', default: 'Manual Admin Approval' })
  refundApprovalMode: string;

  @Column({ type: 'boolean', default: true })
  automaticPaymentReceipts: boolean;

  @Column({ type: 'integer', default: 8 })
  emailTemplatesCount: number;

  @Column({ type: 'boolean', default: true })
  applicationRemindersEnabled: boolean;

  @Column({ type: 'boolean', default: true })
  mentorRemindersEnabled: boolean;

  @Column({ type: 'boolean', default: true })
  employerUpdatesEnabled: boolean;

  @Column({ type: 'boolean', default: false })
  smsDeliveryEnabled: boolean;

  @Column({ type: 'boolean', default: true })
  twoFactorRequiredForAdmins: boolean;

  @Column({ type: 'integer', default: 60 })
  sessionTimeoutMinutes: number;

  @Column({ type: 'integer', default: 12 })
  auditLogRetentionMonths: number;

  @Column({ type: 'integer', default: 0 })
  dataRequestsExportedCount: number;

  @Column({ type: 'integer', default: 0 })
  dataRequestsDeletedCount: number;

  @Column({ type: 'timestamptz', nullable: true, default: UTC_NOW })
  privacyPolicyLastUpdated: Date | null;

  @Column({ type: 'boolean', default: false })
  maintenanceModeEnabled: boolean;

  @Column({ type: 'text', default: 'Admin' })
  updatedBy: string;

  @UpdateDateColumn({ type: 'timestamptz', default: UTC_NOW })
  updatedAt: Date;
}

@Injectable()
export class PlatformSettingModelAction extends AbstractModel<PlatformSetting> {
  constructor(
    @InjectRepository(PlatformSetting) repository: Repository<PlatformSetting>,
  ) {
    super(repository, PlatformSetting);
  }
}
