import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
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

@Entity('user_activity_logs')
export class UserActivityLog extends BaseEntity {
  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'text' })
  actionLabel: string;

  @Column({ type: 'text', nullable: true })
  location: string | null;

  @Column({ type: 'text', nullable: true })
  device: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  metadata: any;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class UserActivityLogModelAction extends AbstractModel<UserActivityLog> {
  constructor(
    @InjectRepository(UserActivityLog) repository: Repository<UserActivityLog>,
  ) {
    super(repository, UserActivityLog);
  }
}
