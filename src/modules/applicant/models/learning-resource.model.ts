import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Check, Column, Entity, Repository } from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('learning_resources')
@Check(
  'learning_resources_audience_check',
  `audience IN ('applicant', 'mentor')`,
)
@Check(
  'learning_resources_file_type_check',
  `file_type IN ('pdf', 'doc', 'mp4', 'video', 'link')`,
)
export class LearningResource extends BaseEntity {
  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text' })
  fileType: 'pdf' | 'doc' | 'mp4' | 'video' | 'link';

  @Column({ type: 'text' })
  fileUrl: string;

  @Column({ type: 'integer', nullable: true })
  pagesCount: number | null;

  @Column({ type: 'integer', nullable: true })
  durationMins: number | null;

  @Column({ type: 'text', default: 'applicant' })
  audience: 'applicant' | 'mentor';

  @Column({ type: 'text', default: 'General' })
  category: string;
}

@Injectable()
export class LearningResourceModelAction extends AbstractModel<LearningResource> {
  constructor(
    @InjectRepository(LearningResource)
    repository: Repository<LearningResource>,
  ) {
    super(repository, LearningResource);
  }
}
