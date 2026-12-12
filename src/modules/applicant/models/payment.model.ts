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
import { Cohort } from '../../application/models/cohort.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('payments')
@Check(
  'payments_payment_method_check',
  `payment_method IN ('Paystack', 'Stripe', 'Paypal', 'Debit Card')`,
)
@Check('payments_payment_type_check', `payment_type IN ('Full', 'Half')`)
@Check(
  'payments_reconciliation_status_check',
  `reconciliation_status IN ('Reconciled', 'Need Review', 'Open', 'Pending')`,
)
@Check(
  'payments_refund_status_check',
  `refund_status IN ('Pending', 'Approved', 'Rejected')`,
)
@Check(
  'payments_status_check',
  `status IN ('Successful', 'Unsuccessful', 'Pending')`,
)
export class Payment extends BaseEntity {
  @Column({ type: 'uuid' })
  profileId: string;

  @Column({ type: 'uuid', nullable: true })
  cohortId: string | null;

  @Column({ type: 'text' })
  paymentTitle: string;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numeric })
  amountPaid: number;

  @Column({ type: 'text' })
  paymentMethod: 'Paystack' | 'Stripe' | 'Paypal' | 'Debit Card';

  @Column({ type: 'text', default: 'Successful' })
  status: 'Successful' | 'Unsuccessful' | 'Pending';

  @Column({ type: 'text', unique: true, nullable: true })
  reference: string | null;

  @Column({ type: 'text', nullable: true })
  receiptUrl: string | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  refundAmount: number;

  @Column({ type: 'text', nullable: true })
  programme: string | null;

  @Column({ type: 'text', default: 'Pending' })
  reconciliationStatus: 'Reconciled' | 'Need Review' | 'Open' | 'Pending';

  @Column({ type: 'text', nullable: true })
  refundStatus: 'Pending' | 'Approved' | 'Rejected' | null;

  @Column({ type: 'text', nullable: true })
  refundReason: string | null;

  @Column({ type: 'timestamptz', nullable: true, default: UTC_NOW })
  updatedAt: Date | null;

  @Column({ type: 'text', default: 'NGN' })
  currency: string;

  @Column({ type: 'text', default: 'Full' })
  paymentType: 'Full' | 'Half';

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numeric,
    default: () => '0.00',
  })
  gatewayFee: number;

  @Column({ type: 'text', default: 'Nigeria' })
  billingCountry: string;

  @Column({ type: 'text', nullable: true })
  receiptId: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  refundEligibleUntil: Date | null;

  @ManyToOne(() => Cohort, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort> | null;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile: Relation<Profile>;
}

@Injectable()
export class PaymentModelAction extends AbstractModel<Payment> {
  constructor(@InjectRepository(Payment) repository: Repository<Payment>) {
    super(repository, Payment);
  }
}
