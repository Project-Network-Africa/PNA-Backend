import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  CreateDateColumn,
  PrimaryGeneratedColumn,
  Repository,
  type Relation,
} from 'typeorm';
import { TimestampedEntity, numeric } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from './cohort.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('applications')
@Check(
  'applications_application_status_check',
  `application_status IN ('Draft', 'Submitted', 'Under Review', 'Accepted', 'Rejected')`,
)
@Check(
  'applications_experience_level_check',
  `experience_level IN ('Beginner', 'Some Experience', 'Experienced')`,
)
@Check(
  'applications_interview_status_check',
  `interview_status IN ('Pending', 'Passed', 'Failed')`,
)
@Check(
  'applications_payment_method_check',
  `payment_method IN ('Paystack', 'Nestuge')`,
)
@Check(
  'applications_payment_status_check',
  `payment_status IN ('Pending', 'Successful', 'Failed')`,
)
@Check(
  'applications_risk_level_check',
  `risk_level IN ('Low', 'Medium', 'High')`,
)
@Check(
  'applications_track_check',
  `track IN ('PRODUCT_DESIGNER', 'FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'PRODUCT_MANAGER', 'BUSINESS_ANALYST', 'PROJECT_COORDINATOR', 'PROJECT_MANAGER', 'CYBERSECURITY', 'DATA_ANALYST')`,
)
@Index('applications_email_cohort_unique_idx', { synchronize: false }) // defined in the baseline migration
export class Application extends TimestampedEntity {
  @Column({ type: 'uuid', unique: true, nullable: true })
  profileId: string | null;

  @Column({ type: 'text' })
  firstName: string;

  @Column({ type: 'text' })
  lastName: string;

  @Column({ type: 'text' })
  email: string;

  @Column({ type: 'text' })
  phoneNumber: string;

  @Column({ type: 'text' })
  country: string;

  @Column({ type: 'text', nullable: true })
  track:
    | 'PRODUCT_DESIGNER'
    | 'FRONTEND_DEVELOPER'
    | 'BACKEND_DEVELOPER'
    | 'PRODUCT_MANAGER'
    | 'BUSINESS_ANALYST'
    | 'PROJECT_COORDINATOR'
    | 'PROJECT_MANAGER'
    | 'CYBERSECURITY'
    | 'DATA_ANALYST'
    | null;

  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({ type: 'text', nullable: true })
  cohortName: string | null;

  @Column({ type: 'text', nullable: true })
  experienceLevel: 'Beginner' | 'Some Experience' | 'Experienced' | null;

  @Column({ type: 'text', nullable: true })
  portfolioLink: string | null;

  @Column({ type: 'text', nullable: true })
  linkedinLink: string | null;

  @Column({ type: 'text', nullable: true })
  resumeUrl: string | null;

  @Column({ type: 'text', nullable: true })
  whyJoin: string | null;

  @Column({ type: 'text', default: 'Paystack' })
  paymentMethod: 'Paystack' | 'Nestuge';

  @Column({ type: 'text', default: 'Pending' })
  paymentStatus: 'Pending' | 'Successful' | 'Failed';

  @Column({ type: 'text', unique: true, nullable: true })
  referenceCode: string | null;

  @Column({ type: 'text', default: 'Draft' })
  applicationStatus:
    'Draft' | 'Submitted' | 'Under Review' | 'Accepted' | 'Rejected';

  @Column({ type: 'integer', default: 1 })
  currentStage: number;

  @Column({ type: 'varchar', length: 120, nullable: true, unique: true })
  paymentOrderId?: string | null; // payment_order_id (e.g., PNA_ORD_...)

  @Column({ type: 'varchar', length: 160, nullable: true })
  paymentTransactionRef?: string | null; // payment_transaction_ref (Nestuge txref)

  @Column({ type: 'varchar', length: 120, nullable: true })
  paymentProductId?: string | null; // payment_product_id

  @Column({ type: 'varchar', length: 120, nullable: true })
  paymentPlanId?: string | null; // payment_plan_id

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  lockedFeeAmount?: string | number | null; // locked_fee_amount

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ type: 'text', nullable: true })
  state: string | null;

  @Column({ type: 'text', nullable: true })
  education: string | null;

  @Column({ type: 'integer', default: 0 })
  yearsOfExperience: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  assessmentScore: number;

  @Column({ type: 'text', default: 'Low' })
  riskLevel: 'Low' | 'Medium' | 'High';

  @Column({ type: 'text', default: 'Pending' })
  interviewStatus: 'Pending' | 'Passed' | 'Failed';

  @Column({ type: 'timestamptz', nullable: true })
  interviewCompletedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  adminNote: string | null;

  @Column({ type: 'text', nullable: true })
  idDocumentUrl: string | null;

  @Column({ type: 'text', default: 'Web Portal' })
  sourceChannel: string;

  @Column({ type: 'text', default: 'Awaiting reviews' })
  stage: string;

  @Column({ type: 'timestamptz', nullable: true })
  moreInfoRequestedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  moreInfoMessage: string | null;

  @Column({ type: 'text', nullable: true })
  profilePictureUrl: string | null;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile> | null;
}

@Entity('payment_transactions')
@Index(['provider', 'providerTxRef'], { unique: true })
export class PaymentTransaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 32 })
  provider: string; // 'Nestuge'

  @Column({ type: 'varchar', length: 160 })
  providerTxRef: string; // unique per provider transaction

  @Column({ type: 'varchar', length: 120 })
  orderId: string; // internal payment_order_id

  @Column({ type: 'uuid' })
  applicationId: string;

  @Column({ type: 'varchar', length: 64 })
  eventType: string;

  @Column({ type: 'varchar', length: 32 })
  status: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  amount?: string | number | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  currency?: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

@Injectable()
export class ApplicationModelAction extends AbstractModel<Application> {
  constructor(
    @InjectRepository(Application) repository: Repository<Application>,
  ) {
    super(repository, Application);
  }
}
