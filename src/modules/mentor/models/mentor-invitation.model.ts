import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Repository,
  type Relation,
} from 'typeorm';
import { UTC_NOW } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';

@Entity('mentor_invitations')
@Check(
  'mentor_invitations_status_check',
  `status IN ('Invited', 'Accepted', 'Expired')`,
)
export class MentorInvitation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  fullName: string;

  @Column({ type: 'text' })
  email: string;

  @Column({ type: 'text' })
  areaOfExpertise: string;

  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({ type: 'text', nullable: true })
  cohortName: string | null;

  @Column({ type: 'text', unique: true })
  inviteToken: string;

  @Column({ type: 'text' })
  registrationUrl: string;

  @Column({ type: 'text', default: 'Invited' })
  status: 'Invited' | 'Accepted' | 'Expired';

  @Column({ type: 'text', default: 'Admin' })
  invitedBy: string;

  @Column({ type: 'timestamptz', default: UTC_NOW })
  invitedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  acceptedAt: Date | null;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;
}

@Injectable()
export class MentorInvitationModelAction extends AbstractModel<MentorInvitation> {
  constructor(
    @InjectRepository(MentorInvitation)
    repository: Repository<MentorInvitation>,
  ) {
    super(repository, MentorInvitation);
  }
}
