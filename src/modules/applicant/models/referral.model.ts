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

@Entity('referrals')
@Check('referrals_status_check', `status IN ('Pending', 'Joined')`)
export class Referral extends BaseEntity {
  @Column({ type: 'uuid' })
  referrerId: string;

  @Column({ type: 'text' })
  referredEmail: string;

  @Column({ type: 'uuid', nullable: true })
  referredProfileId: string | null;

  @Column({ type: 'text', default: 'Pending' })
  status: 'Pending' | 'Joined';

  @ManyToOne(() => Profile, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'referred_profile_id' })
  referredProfile: Relation<Profile> | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'referrer_id' })
  referrer: Relation<Profile>;
}

@Injectable()
export class ReferralModelAction extends AbstractModel<Referral> {
  constructor(@InjectRepository(Referral) repository: Repository<Referral>) {
    super(repository, Referral);
  }
}
