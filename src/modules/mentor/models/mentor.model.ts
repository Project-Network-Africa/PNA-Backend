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
import { BaseEntity, UTC_NOW, numeric } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Team } from '../../applicant/models/team.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('mentors')
@Check(
  'mentors_verification_status_check',
  `verification_status IN ('Pending', 'Approved', 'Rejected')`,
)
@Check('mentors_weekly_capacity_check', '(weekly_capacity > 0)')
export class Mentor extends BaseEntity {
  @Column({ type: 'uuid', unique: true })
  profileId: string;

  @Column({ type: 'text' })
  profession: string;

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  @Column({ type: 'text', default: 'Approved' })
  verificationStatus: 'Pending' | 'Approved' | 'Rejected';

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'integer', default: 10 })
  maxCapacity: number;

  @Column({
    type: 'numeric',
    precision: 3,
    scale: 2,
    transformer: numeric,
    default: () => '4.80',
  })
  rating: number;

  @Column({ type: 'integer', default: 0 })
  ratingsCount: number;

  @Column({ type: 'timestamptz', nullable: true, default: UTC_NOW })
  lastActiveAt: Date | null;

  @Column({ type: 'text', nullable: true })
  country: string | null;

  @Column({ type: 'text', nullable: true })
  state: string | null;

  @Column({ type: 'integer', default: 1 })
  yearsOfExperience: number;

  @Column({ type: 'integer', default: 6 })
  weeklyAvailabilityHours: number;

  @Column({ type: 'text', nullable: true })
  linkedinUrl: string | null;

  @Column({ type: 'text', nullable: true })
  portfolioUrl: string | null;

  @Column({ type: 'boolean', default: false })
  linksVerified: boolean;

  @Column({ type: 'text', nullable: true })
  cvUrl: string | null;

  @Column({ type: 'text', nullable: true })
  idDocUrl: string | null;

  @Column({ type: 'text', nullable: true })
  referenceDocUrl: string | null;

  @Column({ type: 'boolean', default: false })
  documentsChecked: boolean;

  @Column({ type: 'uuid', nullable: true })
  assignedTeamId: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  nextCapacityReviewAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastOfficeHoursAt: Date | null;

  @Column({ type: 'text', nullable: true })
  lastOfficeHoursWindow: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastAcceptedMenteeAt: Date | null;

  @Column({
    type: 'numeric',
    precision: 3,
    scale: 2,
    transformer: numeric,
    nullable: true,
  })
  previousRating: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  ratingUpdatedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  verifiedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  verifiedAt: Date | null;

  @Column({ type: 'integer', default: 10 })
  weeklyCapacity: number;

  @Column({ type: 'boolean', default: true })
  showProfileToMentees: boolean;

  @ManyToOne(() => Team, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_team_id' })
  assignedTeam: Relation<Team> | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class MentorModelAction extends AbstractModel<Mentor> {
  constructor(@InjectRepository(Mentor) repository: Repository<Mentor>) {
    super(repository, Mentor);
  }
}
