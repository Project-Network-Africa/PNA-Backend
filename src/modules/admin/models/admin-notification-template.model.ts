import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Column, Entity, Repository } from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('admin_notification_templates')
export class AdminNotificationTemplate extends BaseEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', default: 'All users' })
  audience: string;

  @Column({ type: 'text', default: 'general' })
  notificationType: string;

  @Column({ type: 'text' })
  subject: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'text', array: true, default: () => "ARRAY['in-app']" })
  channels: string[];

  @Column({ type: 'text', default: 'Admin' })
  createdBy: string;
}

@Injectable()
export class AdminNotificationTemplateModelAction extends AbstractModel<AdminNotificationTemplate> {
  constructor(
    @InjectRepository(AdminNotificationTemplate)
    repository: Repository<AdminNotificationTemplate>,
  ) {
    super(repository, AdminNotificationTemplate);
  }
}
