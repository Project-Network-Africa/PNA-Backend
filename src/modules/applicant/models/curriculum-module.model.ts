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
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';
import { Cohort } from '../../application/models/cohort.model.js';

@Entity('curriculum_modules')
@Check(
  'curriculum_modules_status_check',
  `status IN ('Completed', 'In Progress', 'Upcoming')`,
)
export class CurriculumModule extends BaseEntity {
  @Column({ type: 'uuid' })
  cohortId: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'integer' })
  orderIndex: number;

  @Column({ type: 'text', default: 'Upcoming' })
  status: 'Completed' | 'In Progress' | 'Upcoming';

  @ManyToOne(() => Cohort, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cohort_id' })
  cohort: Relation<Cohort>;
}

@Injectable()
export class CurriculumModuleModelAction extends AbstractModel<CurriculumModule> {
  constructor(
    @InjectRepository(CurriculumModule)
    repository: Repository<CurriculumModule>,
  ) {
    super(repository, CurriculumModule);
  }
}
