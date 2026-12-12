import { MigrationInterface, QueryRunner } from 'typeorm';

export class MentorConstraints1765526400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Registration upserts mentors on profile_id, which Postgres rejects without this.
    // Fails, changing nothing, if a profile already has two mentors rows.
    await queryRunner.query(
      `ALTER TABLE public.mentors ADD CONSTRAINT mentors_profile_id_key UNIQUE (profile_id)`,
    );
    await queryRunner.query(
      `ALTER TABLE public.mentor_activities DROP CONSTRAINT IF EXISTS mentor_activities_activity_type_check`,
    );
    await queryRunner.query(
      `ALTER TABLE public.mentor_activities ADD CONSTRAINT mentor_activities_activity_type_check
       CHECK (activity_type IN ('Meeting', 'Review', 'Feedback', 'Validation', 'Broadcast'))`,
    );
    // TypeORM creates this table in public, where Supabase's REST API exposes it
    await queryRunner.query(
      `ALTER TABLE public.migrations ENABLE ROW LEVEL SECURITY`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE public.mentors DROP CONSTRAINT mentors_profile_id_key`,
    );
    // NOT VALID: keeps any 'Broadcast' rows already saved
    await queryRunner.query(
      `ALTER TABLE public.mentor_activities DROP CONSTRAINT mentor_activities_activity_type_check`,
    );
    await queryRunner.query(
      `ALTER TABLE public.mentor_activities ADD CONSTRAINT mentor_activities_activity_type_check
       CHECK (activity_type IN ('Meeting', 'Review', 'Feedback', 'Validation')) NOT VALID`,
    );
  }
}
