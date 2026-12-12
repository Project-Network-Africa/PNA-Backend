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
import { Mentor } from './mentor.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('mentor_sessions')
@Check(
  'mentor_sessions_status_check',
  `status IN ('Scheduled', 'In Session', 'Completed', 'Cancelled')`,
)
export class MentorSession extends BaseEntity {
  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'text' })
  sessionTitle: string;

  @Column({ type: 'timestamptz' })
  sessionDate: Date;

  @Column({ type: 'text', default: 'Scheduled' })
  status: 'Scheduled' | 'In Session' | 'Completed' | 'Cancelled';

  @Column({ type: 'text', nullable: true })
  meetingLink: string | null;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class MentorSessionModelAction extends AbstractModel<MentorSession> {
  constructor(
    @InjectRepository(MentorSession) repository: Repository<MentorSession>,
  ) {
    super(repository, MentorSession);
  }
}
