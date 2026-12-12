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
import { Mentor } from './mentor.model.js';

@Entity('mentee_private_notes')
export class MenteePrivateNote extends BaseEntity {
  @Column({ type: 'uuid' })
  menteeId: string;

  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'text' })
  note: string;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentee_id' })
  mentee: Relation<Profile>;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;
}

@Injectable()
export class MenteePrivateNoteModelAction extends AbstractModel<MenteePrivateNote> {
  constructor(
    @InjectRepository(MenteePrivateNote)
    repository: Repository<MenteePrivateNote>,
  ) {
    super(repository, MenteePrivateNote);
  }
}
