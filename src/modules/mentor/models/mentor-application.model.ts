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

@Entity('mentor_applications')
@Check(
  'mentor_applications_application_status_check',
  `application_status IN ('Submitted', 'Under Review', 'Accepted', 'Rejected')`,
)
export class MentorApplication extends TimestampedEntity {
  @Column({ type: 'uuid', nullable: true })
  profileId: string | null;

  @Column({ type: 'text' })
  firstName: string;

  @Column({ type: 'text' })
  lastName: string;

  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ type: 'text' })
  phoneNumber: string;

  @Column({ type: 'text', nullable: true })
  country: string | null;

  @Column({ type: 'text', nullable: true })
  state: string | null;

  @Column({ type: 'text' })
  profession: string;

  @Column({ type: 'integer', default: 1 })
  yearsOfExperience: number;

  @Column({ type: 'integer', default: 6 })
  weeklyAvailabilityHours: number;

  @Column({ type: 'text', nullable: true })
  linkedinLink: string | null;

  @Column({ type: 'text', nullable: true })
  portfolioLink: string | null;

  @Column({ type: 'text', nullable: true })
  resumeUrl: string | null;

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  @Column({ type: 'text', unique: true, nullable: true })
  referenceCode: string | null;

  @Column({ type: 'text', default: 'Under Review' })
  applicationStatus: 'Submitted' | 'Under Review' | 'Accepted' | 'Rejected';

  @Column({ type: 'text', nullable: true })
  reviewedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  currentRole: string | null;

  @Column({ type: 'text', nullable: true })
  projectImpact: string | null;

  @Column({ type: 'text', nullable: true })
  mentoringExperience: string | null;

  @Column({ type: 'text', nullable: true })
  motivation: string | null;

  @Column({ type: 'text', nullable: true })
  timezone: string | null;

  @Column({ type: 'text', nullable: true })
  availabilityDuration: string | null;

  @Column({ type: 'boolean', nullable: true })
  comfortableValidating: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  understandsModel: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  readyForResponsibility: boolean | null;

  @Column({ type: 'text', nullable: true })
  additionalInfo: string | null;

  @ManyToOne(() => Profile, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile> | null;
}

@Injectable()
export class MentorApplicationModelAction extends AbstractModel<MentorApplication> {
  constructor(
    @InjectRepository(MentorApplication)
    repository: Repository<MentorApplication>,
  ) {
    super(repository, MentorApplication);
  }
}
