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

@Entity('employers')
@Check(
  'employers_verification_status_check',
  `verification_status IN ('Pending', 'Verified', 'Rejected')`,
)
export class Employer extends TimestampedEntity {
  @Column({ type: 'uuid', unique: true, nullable: true })
  profileId: string | null;

  @Column({ type: 'text' })
  companyName: string;

  @Column({ type: 'text' })
  companyEmail: string;

  @Column({ type: 'text', nullable: true })
  industry: string | null;

  @Column({ type: 'text', nullable: true })
  website: string | null;

  @Column({ type: 'text', default: 'Pending' })
  verificationStatus: 'Pending' | 'Verified' | 'Rejected';

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile> | null;
}

@Injectable()
export class EmployerModelAction extends AbstractModel<Employer> {
  constructor(@InjectRepository(Employer) repository: Repository<Employer>) {
    super(repository, Employer);
  }
}
