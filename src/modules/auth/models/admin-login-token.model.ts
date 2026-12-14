import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Column, Entity, Repository } from 'typeorm';
import { BaseEntity } from '../../../database/base-model.js';
import { AbstractModel } from '../../../util/abstract-model.js';

@Entity('admin_login_tokens')
export class AdminLoginToken extends BaseEntity {
  @Column({ type: 'text' })
  email: string;

  @Column({ type: 'text', unique: true })
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;
}

@Injectable()
export class AdminLoginTokenModelAction extends AbstractModel<AdminLoginToken> {
  constructor(
    @InjectRepository(AdminLoginToken) repository: Repository<AdminLoginToken>,
  ) {
    super(repository, AdminLoginToken);
  }
}
