import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Column, Entity, Repository } from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('support_faqs')
export class SupportFaq extends BaseEntity {
  @Column({ type: 'text' })
  question: string;

  @Column({ type: 'text' })
  answer: string;

  @Column({ type: 'integer', nullable: true, default: 0 })
  orderIndex: number | null;
}

@Injectable()
export class SupportFaqModelAction extends AbstractModel<SupportFaq> {
  constructor(
    @InjectRepository(SupportFaq) repository: Repository<SupportFaq>,
  ) {
    super(repository, SupportFaq);
  }
}
