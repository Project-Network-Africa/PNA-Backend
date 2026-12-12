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
import { Profile } from '../../auth/models/profile.model.js';

@Entity('notifications')
@Check(
  'notifications_type_check',
  `type IN ('payment', 'cohort', 'mentor', 'pna_info', 'general')`,
)
export class Notification extends BaseEntity {
  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'text' })
  type: 'payment' | 'cohort' | 'mentor' | 'pna_info' | 'general';

  @Column({ type: 'boolean', nullable: true, default: false })
  isRead: boolean | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class NotificationModelAction extends AbstractModel<Notification> {
  constructor(
    @InjectRepository(Notification) repository: Repository<Notification>,
  ) {
    super(repository, Notification);
  }
}
