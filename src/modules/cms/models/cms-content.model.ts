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

@Entity('cms_contents')
@Check(
  'cms_contents_status_check',
  `status IN ('Published', 'Draft', 'Scheduled', 'Needs Review')`,
)
export class CmsContent extends TimestampedEntity {
  @Column({ type: 'text', unique: true })
  slug: string;

  @Column({ type: 'text' })
  section: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  subtitle: string | null;

  @Column({ type: 'text', nullable: true })
  body: string | null;

  @Column({ type: 'text', nullable: true })
  mediaUrl: string | null;

  @Column({ type: 'jsonb', nullable: true, default: () => "'{}'" })
  metadata: any;

  @Column({ type: 'boolean', nullable: true, default: true })
  isPublished: boolean | null;

  @Column({ type: 'text', default: 'Blog Post' })
  contentType: string;

  @Column({ type: 'text', default: 'General' })
  category: string;

  @Column({ type: 'text', default: 'PN Africa Team' })
  authorName: string;

  @Column({ type: 'uuid', nullable: true })
  authorId: string | null;

  @Column({ type: 'text', default: 'Draft' })
  status: 'Published' | 'Draft' | 'Scheduled' | 'Needs Review';

  @Column({ type: 'boolean', default: false })
  isFeatured: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  scheduledAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  reviewNotes: string | null;

  @ManyToOne(() => Profile, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'author_id' })
  author: Relation<Profile> | null;
}

@Injectable()
export class CmsContentModelAction extends AbstractModel<CmsContent> {
  constructor(
    @InjectRepository(CmsContent) repository: Repository<CmsContent>,
  ) {
    super(repository, CmsContent);
  }
}
