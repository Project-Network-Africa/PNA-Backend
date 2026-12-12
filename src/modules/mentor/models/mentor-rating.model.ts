import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  Repository,
  Unique,
  type Relation,
} from 'typeorm';
import { TimestampedEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Profile } from '../../auth/models/profile.model.js';
import { Mentor } from './mentor.model.js';

@Entity('mentor_ratings')
@Unique(['mentorId', 'menteeId'])
@Check('mentor_ratings_rating_check', '((rating >= 1) AND (rating <= 5))')
export class MentorRating extends TimestampedEntity {
  @Column({ type: 'uuid' })
  mentorId: string;

  @Column({ type: 'uuid' })
  menteeId: string;

  @Column({ type: 'smallint' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentee_id' })
  mentee: Relation<Profile>;

  @ManyToOne(() => Mentor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mentor_id' })
  mentor: Relation<Mentor>;
}

@Injectable()
export class MentorRatingModelAction extends AbstractModel<MentorRating> {
  constructor(
    @InjectRepository(MentorRating) repository: Repository<MentorRating>,
  ) {
    super(repository, MentorRating);
  }
}
