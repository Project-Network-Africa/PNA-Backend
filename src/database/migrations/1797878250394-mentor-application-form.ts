import { MigrationInterface, QueryRunner } from 'typeorm';

export class MentorApplicationForm1797878250394 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Nullable: applications sent with the old form don't have these answers
    await queryRunner.query(`
      ALTER TABLE public.mentor_applications
        ALTER COLUMN country DROP NOT NULL,
        ADD COLUMN "current_role" text,
        ADD COLUMN project_impact text,
        ADD COLUMN mentoring_experience text,
        ADD COLUMN motivation text,
        ADD COLUMN timezone text,
        ADD COLUMN availability_duration text,
        ADD COLUMN comfortable_validating boolean,
        ADD COLUMN understands_model boolean,
        ADD COLUMN ready_for_responsibility boolean,
        ADD COLUMN additional_info text
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE public.mentor_applications SET country = '' WHERE country IS NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE public.mentor_applications
        ALTER COLUMN country SET NOT NULL,
        DROP COLUMN "current_role",
        DROP COLUMN project_impact,
        DROP COLUMN mentoring_experience,
        DROP COLUMN motivation,
        DROP COLUMN timezone,
        DROP COLUMN availability_duration,
        DROP COLUMN comfortable_validating,
        DROP COLUMN understands_model,
        DROP COLUMN ready_for_responsibility,
        DROP COLUMN additional_info
    `);
  }
}
