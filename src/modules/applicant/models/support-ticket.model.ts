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
import { TimestampedEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('support_tickets')
@Check(
  'support_tickets_status_check',
  `status IN ('Open', 'In Progress', 'Resolved')`,
)
export class SupportTicket extends TimestampedEntity {
  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'text' })
  subject: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'text', default: 'Open' })
  status: 'Open' | 'In Progress' | 'Resolved';

  @Column({ type: 'text', nullable: true })
  adminReply: string | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class SupportTicketModelAction extends AbstractModel<SupportTicket> {
  constructor(
    @InjectRepository(SupportTicket) repository: Repository<SupportTicket>,
  ) {
    super(repository, SupportTicket);
  }
}
