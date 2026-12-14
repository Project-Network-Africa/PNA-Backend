import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Column, Entity, Repository } from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('tracks')
export class Track extends BaseEntity {
  @Column({ type: 'text', unique: true })
  code: string;

  @Column({ type: 'text' })
  label: string;

  @Column({ type: 'boolean', nullable: true, default: true })
  isActive: boolean | null;
}

@Injectable()
export class TrackModelAction extends AbstractModel<Track> {
  constructor(@InjectRepository(Track) repository: Repository<Track>) {
    super(repository, Track);
  }
}
