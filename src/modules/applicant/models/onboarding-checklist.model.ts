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

@Entity('onboarding_checklist')
export class OnboardingChecklist extends BaseEntity {
  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'text' })
  stepTitle: string;

  @Column({ type: 'text', nullable: true })
  stepDescription: string | null;

  @Column({ type: 'integer' })
  stepOrder: number;

  @Column({ type: 'boolean', nullable: true, default: false })
  isCompleted: boolean | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class OnboardingChecklistModelAction extends AbstractModel<OnboardingChecklist> {
  constructor(
    @InjectRepository(OnboardingChecklist)
    repository: Repository<OnboardingChecklist>,
  ) {
    super(repository, OnboardingChecklist);
  }
}
