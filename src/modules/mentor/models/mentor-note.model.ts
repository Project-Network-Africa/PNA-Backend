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
import { Mentor } from './mentor.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('mentor_notes')
export class MentorNote extends BaseEntity {
  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'text' })
  note: string;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class MentorNoteModelAction extends AbstractModel<MentorNote> {
  constructor(
    @InjectRepository(MentorNote) repository: Repository<MentorNote>,
  ) {
    super(repository, MentorNote);
  }
}
