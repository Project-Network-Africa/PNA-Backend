import { Logger } from '@nestjs/common';
import * as dotenv from 'dotenv';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { SnakeNamingStrategy } from './base-model.js';

dotenv.config({ path: join(import.meta.dirname, '../../.env'), quiet: true });

const url = process.env.SUPABASE_DB_URL;
if (!url) throw new Error('SUPABASE_DB_URL is not set (see .env.example)');

const rawCa = process.env.SUPABASE_DB_CA?.trim();
const ca = rawCa ? rawCa.replace(/\\n/g, '\n') : undefined;

// Entities and migrations are loaded by glob. Under ts (dev/tests) the files
// end in .ts, in the compiled build they end in .js.
const fileExt = import.meta.filename.endsWith('.ts') ? 'ts' : 'js';

export const dataSource = new DataSource({
  type: 'postgres',
  url,
  // shortcut: without SUPABASE_DB_CA traffic is encrypted but the server isn't verified, set it in production
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
  entities: [join(import.meta.dirname, `../modules/**/models/*.${fileExt}`)],
  migrations: [join(import.meta.dirname, `migrations/*.${fileExt}`)],
  namingStrategy: new SnakeNamingStrategy(),
  uuidExtension: 'uuid-ossp',
  synchronize: false,
  logging: false,
});

/**
 * Initializes the data source (if TypeOrmModule hasn't already) and runs any
 * pending migrations. Not called on boot: use `npm run migration:run`.
 */
export const initializeDataSource = async () => {
  const logger = new Logger('database');

  if (!dataSource.isInitialized) {
    await dataSource.initialize();
    logger.log('Data source initialized');
  }

  const migrations = await dataSource.runMigrations();
  if (migrations.length > 0) {
    logger.log(`Ran ${migrations.length} migration(s)`);
  }
};
