import {
  CreateDateColumn,
  DefaultNamingStrategy,
  PrimaryGeneratedColumn,
  Table,
  UpdateDateColumn,
} from 'typeorm';

/** Maps camelCase properties to the snake_case columns and Postgres default constraint names in sql.txt. */
export class SnakeNamingStrategy extends DefaultNamingStrategy {
  columnName(propertyName: string, customName: string): string {
    return (
      customName || propertyName.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
    );
  }
  primaryKeyName(table: Table | string): string {
    return `${this.getTableName(table)}_pkey`;
  }
  uniqueConstraintName(table: Table | string, columns: string[]): string {
    return `${this.getTableName(table)}_${columns.join('_')}_key`;
  }
  foreignKeyName(table: Table | string, columns: string[]): string {
    return `${this.getTableName(table)}_${columns.join('_')}_fkey`;
  }
}

// pg returns numeric as a string; supabase-js returns a number, and the services do arithmetic on it
export const numeric = {
  to: (value: unknown) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

// no ::text cast: TypeORM strips casts when comparing defaults
export const UTC_NOW = () => "timezone('utc', now())";

export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ type: 'timestamptz', default: UTC_NOW })
  createdAt: Date;
}

/** For the tables that also have updated_at (most don't). */
export abstract class TimestampedEntity extends BaseEntity {
  @UpdateDateColumn({ type: 'timestamptz', default: UTC_NOW })
  updatedAt: Date;
}
