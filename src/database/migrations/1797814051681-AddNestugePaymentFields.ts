import { MigrationInterface, QueryRunner } from "typeorm";

export class AddNestugePaymentFields1797814051681 implements MigrationInterface {
    name = 'AddNestugePaymentFields1797814051681'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "profiles" DROP CONSTRAINT "profiles_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "password_reset_tokens" DROP CONSTRAINT "password_reset_tokens_user_id_fkey"`);
        await queryRunner.query(`CREATE TABLE "applicant_progress_history" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "profile_id" uuid NOT NULL, "old_percentage" numeric(5,2) NOT NULL, "new_percentage" numeric(5,2) NOT NULL, "recorded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc', now()), CONSTRAINT "applicant_progress_history_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "payment_transactions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "provider" character varying(32) NOT NULL, "provider_tx_ref" character varying(160) NOT NULL, "order_id" character varying(120) NOT NULL, "application_id" uuid NOT NULL, "event_type" character varying(64) NOT NULL, "status" character varying(32) NOT NULL, "amount" numeric(12,2), "currency" character varying(16), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_d2eb09180e6496c83b140b9a80" ON "payment_transactions"  ("provider", "provider_tx_ref") `);
        await queryRunner.query(`CREATE TABLE "mentor_broadcasts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc', now()), "mentor_id" uuid NOT NULL, "message" text NOT NULL, "recipients_count" integer NOT NULL DEFAULT '0', CONSTRAINT "mentor_broadcasts_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "mentor_ratings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc', now()), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc', now()), "mentor_id" uuid NOT NULL, "mentee_id" uuid NOT NULL, "rating" smallint NOT NULL, "comment" text, CONSTRAINT "mentor_ratings_mentor_id_mentee_id_key" UNIQUE ("mentor_id", "mentee_id"), CONSTRAINT "mentor_ratings_rating_check" CHECK (((rating >= 1) AND (rating <= 5))), CONSTRAINT "mentor_ratings_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "mentor_weekly_hours" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "mentor_id" uuid NOT NULL, "day_of_week" smallint NOT NULL, "start_time" TIME, "end_time" TIME, "enabled" boolean NOT NULL DEFAULT false, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc', now()), CONSTRAINT "mentor_weekly_hours_mentor_id_day_of_week_key" UNIQUE ("mentor_id", "day_of_week"), CONSTRAINT "mentor_weekly_hours_day_of_week_check" CHECK (((day_of_week >= 1) AND (day_of_week <= 7))), CONSTRAINT "mentor_weekly_hours_check" CHECK (((NOT enabled) OR ((start_time IS NOT NULL) AND (end_time IS NOT NULL) AND (start_time < end_time)))), CONSTRAINT "mentor_weekly_hours_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "mentors" ADD "weekly_capacity" integer NOT NULL DEFAULT '10'`);
        await queryRunner.query(`ALTER TABLE "mentors" ADD "show_profile_to_mentees" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "learning_resources" ADD "audience" text NOT NULL DEFAULT 'applicant'`);
        await queryRunner.query(`ALTER TABLE "learning_resources" ADD "category" text NOT NULL DEFAULT 'General'`);
        await queryRunner.query(`ALTER TABLE "applications" ADD "payment_order_id" character varying(120)`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "applications_payment_order_id_key" UNIQUE ("payment_order_id")`);
        await queryRunner.query(`ALTER TABLE "applications" ADD "payment_product_id" character varying(120)`);
        await queryRunner.query(`ALTER TABLE "applications" ADD "payment_plan_id" character varying(120)`);
        await queryRunner.query(`ALTER TABLE "mentee_submissions" ADD "due_at" TIMESTAMP WITH TIME ZONE DEFAULT (timezone('utc', now()) + '3 days')`);
        await queryRunner.query(`ALTER TABLE "mentee_submissions" ADD "review_criteria" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`ALTER TABLE "admin_notification_broadcasts" ALTER COLUMN "channels" SET DEFAULT ARRAY['in-app']`);
        await queryRunner.query(`ALTER TABLE "admin_notification_templates" ALTER COLUMN "channels" SET DEFAULT ARRAY['in-app']`);
        await queryRunner.query(`ALTER TABLE "cohort_fee_notifications" ALTER COLUMN "channels" SET DEFAULT ARRAY['email', 'in-app']`);
        await queryRunner.query(`ALTER TABLE "applications" DROP COLUMN "payment_transaction_ref"`);
        await queryRunner.query(`ALTER TABLE "applications" ADD "payment_transaction_ref" character varying(160)`);
        await queryRunner.query(`ALTER TABLE "applications" ALTER COLUMN "locked_fee_amount" TYPE numeric(12,2)`);
        await queryRunner.query(`ALTER TABLE "mentors" ADD CONSTRAINT "mentors_weekly_capacity_check" CHECK ((weekly_capacity > 0))`);
        await queryRunner.query(`ALTER TABLE "learning_resources" ADD CONSTRAINT "learning_resources_audience_check" CHECK (audience IN ('applicant', 'mentor'))`);
        await queryRunner.query(`ALTER TABLE "applicant_progress_history" ADD CONSTRAINT "applicant_progress_history_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "mentor_broadcasts" ADD CONSTRAINT "mentor_broadcasts_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "mentor_ratings" ADD CONSTRAINT "mentor_ratings_mentee_id_fkey" FOREIGN KEY ("mentee_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "mentor_ratings" ADD CONSTRAINT "mentor_ratings_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "mentor_weekly_hours" ADD CONSTRAINT "mentor_weekly_hours_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "mentor_weekly_hours" DROP CONSTRAINT "mentor_weekly_hours_mentor_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "mentor_ratings" DROP CONSTRAINT "mentor_ratings_mentor_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "mentor_ratings" DROP CONSTRAINT "mentor_ratings_mentee_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "mentor_broadcasts" DROP CONSTRAINT "mentor_broadcasts_mentor_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "applicant_progress_history" DROP CONSTRAINT "applicant_progress_history_profile_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "learning_resources" DROP CONSTRAINT "learning_resources_audience_check"`);
        await queryRunner.query(`ALTER TABLE "mentors" DROP CONSTRAINT "mentors_weekly_capacity_check"`);
        await queryRunner.query(`ALTER TABLE "applications" ALTER COLUMN "locked_fee_amount" TYPE numeric(10,2)`);
        await queryRunner.query(`ALTER TABLE "applications" DROP COLUMN "payment_transaction_ref"`);
        await queryRunner.query(`ALTER TABLE "applications" ADD "payment_transaction_ref" text`);
        await queryRunner.query(`ALTER TABLE "cohort_fee_notifications" ALTER COLUMN "channels" SET DEFAULT ARRAY['email', 'in-app'`);
        await queryRunner.query(`ALTER TABLE "admin_notification_templates" ALTER COLUMN "channels" SET DEFAULT ARRAY['in-app'`);
        await queryRunner.query(`ALTER TABLE "admin_notification_broadcasts" ALTER COLUMN "channels" SET DEFAULT ARRAY['in-app'`);
        await queryRunner.query(`ALTER TABLE "mentee_submissions" DROP COLUMN "review_criteria"`);
        await queryRunner.query(`ALTER TABLE "mentee_submissions" DROP COLUMN "due_at"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP COLUMN "payment_plan_id"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP COLUMN "payment_product_id"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "applications_payment_order_id_key"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP COLUMN "payment_order_id"`);
        await queryRunner.query(`ALTER TABLE "learning_resources" DROP COLUMN "category"`);
        await queryRunner.query(`ALTER TABLE "learning_resources" DROP COLUMN "audience"`);
        await queryRunner.query(`ALTER TABLE "mentors" DROP COLUMN "show_profile_to_mentees"`);
        await queryRunner.query(`ALTER TABLE "mentors" DROP COLUMN "weekly_capacity"`);
        await queryRunner.query(`DROP TABLE "mentor_weekly_hours"`);
        await queryRunner.query(`DROP TABLE "mentor_ratings"`);
        await queryRunner.query(`DROP TABLE "mentor_broadcasts"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d2eb09180e6496c83b140b9a80"`);
        await queryRunner.query(`DROP TABLE "payment_transactions"`);
        await queryRunner.query(`DROP TABLE "applicant_progress_history"`);
        await queryRunner.query(`ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
