import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Repository,
  Unique,
  type Relation,
} from 'typeorm';
import { UTC_NOW } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('applicant_certificates')
@Unique(['profileId', 'cohortId'])
export class ApplicantCertificate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'uuid' })
  cohortId: string;

  @Column({ type: 'text' })
  certificateUrl: string;

  @Column({ type: 'timestamptz', default: UTC_NOW })
  issuedAt: Date;

  @ManyToOne(() => Cohort, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort>;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class ApplicantCertificateModelAction extends AbstractModel<ApplicantCertificate> {
  constructor(
    @InjectRepository(ApplicantCertificate)
    repository: Repository<ApplicantCertificate>,
  ) {
    super(repository, ApplicantCertificate);
  }
}
