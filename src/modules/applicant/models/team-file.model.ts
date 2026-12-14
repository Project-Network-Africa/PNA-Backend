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
import { Team } from './team.model.js';
import { Profile } from '../../auth/models/profile.model.js';

@Entity('team_files')
export class TeamFile extends BaseEntity {
  @Column({ type: 'uuid' })
  teamId: string;

  @Column({ type: 'uuid' })
  uploaderId: string;

  @Column({ type: 'text' })
  fileName: string;

  @Column({ type: 'text' })
  fileUrl: string;

  @Column({ type: 'text' })
  fileType: string;

  @ManyToOne(() => Team, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'team_id' })
  team: Relation<Team>;

  @ManyToOne(() => Profile, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'uploader_id' })
  uploader: Relation<Profile>;
}

@Injectable()
export class TeamFileModelAction extends AbstractModel<TeamFile> {
  constructor(@InjectRepository(TeamFile) repository: Repository<TeamFile>) {
    super(repository, TeamFile);
  }
}
