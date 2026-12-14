import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Check, Column, Entity, Repository } from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('admin_scheduled_reports')
@Check(
  'admin_scheduled_reports_cadence_check',
  `cadence IN ('Daily', 'Weekly', 'Monthly')`,
)
@Check(
  'admin_scheduled_reports_file_extension_check',
  `file_extension IN ('CSV', 'XLSX', 'PDF', 'JSON')`,
)
export class AdminScheduledReport extends BaseEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  reportType: string;

  @Column({ type: 'text', default: 'Weekly' })
  cadence: 'Daily' | 'Weekly' | 'Monthly';

  @Column({ type: 'text', default: 'CSV' })
  fileExtension: 'CSV' | 'XLSX' | 'PDF' | 'JSON';

  @Column({ type: 'text', array: true, default: () => 'ARRAY[]' })
  recipients: string[];

  @Column({ type: 'jsonb', default: () => "'{}'" })
  filters: any;

  @Column({ type: 'timestamptz' })
  nextRunAt: Date;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'text', default: 'Admin' })
  createdBy: string;
}

@Injectable()
export class AdminScheduledReportModelAction extends AbstractModel<AdminScheduledReport> {
  constructor(
    @InjectRepository(AdminScheduledReport)
    repository: Repository<AdminScheduledReport>,
  ) {
    super(repository, AdminScheduledReport);
  }
}
