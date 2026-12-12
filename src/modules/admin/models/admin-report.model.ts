import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Check, Column, Entity, Repository } from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('admin_reports')
@Check(
  'admin_reports_file_extension_check',
  `file_extension IN ('CSV', 'XLSX', 'PDF', 'JSON')`,
)
@Check(
  'admin_reports_status_check',
  `status IN ('Ready', 'Processing', 'Failed')`,
)
export class AdminReport extends BaseEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  reportType: string;

  @Column({ type: 'text', default: 'On-Demand' })
  cadence: string;

  @Column({ type: 'text', default: 'CSV' })
  fileExtension: 'CSV' | 'XLSX' | 'PDF' | 'JSON';

  @Column({ type: 'text', default: 'Ready' })
  status: 'Ready' | 'Processing' | 'Failed';

  @Column({ type: 'jsonb', default: () => "'{}'" })
  filters: any;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  summaryData: any;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  rowsData: any;

  @Column({ type: 'text', default: 'Admin' })
  createdBy: string;
}

@Injectable()
export class AdminReportModelAction extends AbstractModel<AdminReport> {
  constructor(
    @InjectRepository(AdminReport) repository: Repository<AdminReport>,
  ) {
    super(repository, AdminReport);
  }
}
