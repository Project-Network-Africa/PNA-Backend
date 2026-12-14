import { MigrationInterface, QueryRunner } from 'typeorm';

/** The whole schema as of the move to migrations. Never edit: add a new migration instead. */
export class Baseline1765440000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // The existing database was built by hand from this same SQL: record it as applied, touch nothing
    if (await queryRunner.hasTable('public.profiles')) return;

    await queryRunner.query(SCHEMA);
  }

  async down(): Promise<void> {
    throw new Error(
      'Reverting the baseline would drop every table and its data',
    );
  }
}

const SCHEMA = `
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  insert into public.profiles (id, first_name, last_name, email, role)
  values (
    new.id,
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    new.email,
    coalesce(new.raw_user_meta_data ->> 'role', 'Applicant')
  );
  return new;
end;
$$;

CREATE FUNCTION public.log_applicant_progress() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if tg_op = 'INSERT' or new.completion_percentage is distinct from old.completion_percentage then
    insert into public.applicant_progress_history (profile_id, old_percentage, new_percentage)
    values (
      new.profile_id,
      coalesce(case when tg_op = 'UPDATE' then old.completion_percentage end, new.completion_percentage, 0),
      coalesce(new.completion_percentage, 0)
    );
  end if;
  return new;
end;
$$;

CREATE TABLE public.admin_audit_logs (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    cohort_id uuid,
    actor_name text NOT NULL,
    action_type text NOT NULL,
    description text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT admin_audit_logs_action_type_check CHECK ((action_type = ANY (ARRAY['APPLICATION_SUBMITTED'::text, 'MENTOR_VERIFIED'::text, 'ACCOUNT_APPROVED'::text, 'PAYMENT_RECEIVED'::text, 'TRACK_PUBLISHED'::text, 'COHORT_CREATED'::text, 'CONTENT_PUBLISHED'::text])))
);

CREATE TABLE public.admin_login_tokens (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    email text NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.admin_notification_broadcasts (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    audience text DEFAULT 'All users'::text NOT NULL,
    cohort_label text DEFAULT 'All Cohorts'::text NOT NULL,
    notification_type text DEFAULT 'general'::text NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    channels text[] DEFAULT ARRAY['in-app'::text] NOT NULL,
    status text DEFAULT 'Sent'::text NOT NULL,
    scheduled_for timestamp with time zone,
    total_recipients integer DEFAULT 0 NOT NULL,
    delivered_count integer DEFAULT 0 NOT NULL,
    failed_count integer DEFAULT 0 NOT NULL,
    email_delivered_count integer DEFAULT 0 NOT NULL,
    email_total_count integer DEFAULT 0 NOT NULL,
    email_opened_rate_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    email_failed_rate_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    bounced_emails_count integer DEFAULT 0 NOT NULL,
    in_app_delivered_count integer DEFAULT 0 NOT NULL,
    in_app_total_count integer DEFAULT 0 NOT NULL,
    in_app_read_rate_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    in_app_failed_rate_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    sms_delivered_count integer DEFAULT 0 NOT NULL,
    sms_total_count integer DEFAULT 0 NOT NULL,
    sms_read_rate_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    sms_failed_rate_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    invalid_phones_count integer DEFAULT 0 NOT NULL,
    created_by text DEFAULT 'Admin'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT admin_notification_broadcasts_status_check CHECK ((status = ANY (ARRAY['Sent'::text, 'Scheduled'::text, 'Partial'::text, 'Failed'::text])))
);

CREATE TABLE public.admin_notification_templates (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    audience text DEFAULT 'All users'::text NOT NULL,
    notification_type text DEFAULT 'general'::text NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    channels text[] DEFAULT ARRAY['in-app'::text] NOT NULL,
    created_by text DEFAULT 'Admin'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.admin_reports (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    report_type text NOT NULL,
    cadence text DEFAULT 'On-Demand'::text NOT NULL,
    file_extension text DEFAULT 'CSV'::text NOT NULL,
    status text DEFAULT 'Ready'::text NOT NULL,
    filters jsonb DEFAULT '{}'::jsonb NOT NULL,
    summary_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    rows_data jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by text DEFAULT 'Admin'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT admin_reports_file_extension_check CHECK ((file_extension = ANY (ARRAY['CSV'::text, 'XLSX'::text, 'PDF'::text, 'JSON'::text]))),
    CONSTRAINT admin_reports_status_check CHECK ((status = ANY (ARRAY['Ready'::text, 'Processing'::text, 'Failed'::text])))
);

CREATE TABLE public.admin_scheduled_reports (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    report_type text NOT NULL,
    cadence text DEFAULT 'Weekly'::text NOT NULL,
    file_extension text DEFAULT 'CSV'::text NOT NULL,
    recipients text[] DEFAULT ARRAY[]::text[] NOT NULL,
    filters jsonb DEFAULT '{}'::jsonb NOT NULL,
    next_run_at timestamp with time zone NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_by text DEFAULT 'Admin'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT admin_scheduled_reports_cadence_check CHECK ((cadence = ANY (ARRAY['Daily'::text, 'Weekly'::text, 'Monthly'::text]))),
    CONSTRAINT admin_scheduled_reports_file_extension_check CHECK ((file_extension = ANY (ARRAY['CSV'::text, 'XLSX'::text, 'PDF'::text, 'JSON'::text])))
);

CREATE TABLE public.applicant_badges (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    cohort_id uuid,
    badge_name text NOT NULL,
    description text,
    icon_url text,
    earned_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.applicant_balances (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    cohort_id uuid,
    total_due numeric(10,2) DEFAULT 0.00 NOT NULL,
    amount_paid numeric(10,2) DEFAULT 0.00 NOT NULL,
    outstanding_balance numeric(10,2) DEFAULT 0.00 NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.applicant_certificates (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    cohort_id uuid NOT NULL,
    certificate_url text NOT NULL,
    issued_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.applicant_details (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    profession text NOT NULL,
    cohort_id uuid,
    mentor_id uuid,
    team_id uuid,
    project_id uuid,
    completion_percentage numeric(5,2) DEFAULT 0.00,
    team_completion_percentage numeric(5,2) DEFAULT 0.00,
    stage text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    submitted_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    review_at timestamp with time zone,
    interview_at timestamp with time zone,
    cohort_match_at timestamp with time zone,
    onboarding_at timestamp with time zone,
    bio text,
    skills text[],
    portfolio_link text,
    resume_url text,
    linkedin_link text,
    phone_number text,
    location text,
    mentorship_credits_months integer DEFAULT 0 NOT NULL,
    profile_picture_url text,
    CONSTRAINT applicant_details_stage_check CHECK ((stage = ANY (ARRAY['Applied'::text, 'Awaiting reviews'::text, 'Interview'::text, 'Cohort Match'::text, 'Onboarding'::text, 'Active'::text])))
);

CREATE TABLE public.applicant_progress_history (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    old_percentage numeric(5,2) NOT NULL,
    new_percentage numeric(5,2) NOT NULL,
    recorded_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.applicant_projects (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    project_id uuid NOT NULL,
    profession text NOT NULL,
    status text DEFAULT 'Not Started'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT applicant_projects_status_check CHECK ((status = ANY (ARRAY['Not Started'::text, 'In Progress'::text, 'Completed'::text])))
);

CREATE TABLE public.applicant_settings (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    email_mentors_feedback boolean DEFAULT true,
    email_deadlines boolean DEFAULT true,
    sms_session_reminder boolean DEFAULT false,
    show_profile_to_employers boolean DEFAULT true,
    allow_analytics_cookies boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.applications (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid,
    first_name text NOT NULL,
    last_name text NOT NULL,
    email text NOT NULL,
    phone_number text NOT NULL,
    country text NOT NULL,
    track text,
    cohort_id uuid,
    cohort_name text,
    experience_level text,
    portfolio_link text,
    linkedin_link text,
    resume_url text,
    why_join text,
    payment_method text DEFAULT 'Paystack'::text NOT NULL,
    payment_status text DEFAULT 'Pending'::text NOT NULL,
    reference_code text,
    application_status text DEFAULT 'Draft'::text NOT NULL,
    current_stage integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    payment_transaction_ref text,
    paid_at timestamp with time zone,
    state text,
    education text,
    years_of_experience integer DEFAULT 0 NOT NULL,
    assessment_score numeric(5,2) DEFAULT 0.00 NOT NULL,
    risk_level text DEFAULT 'Low'::text NOT NULL,
    interview_status text DEFAULT 'Pending'::text NOT NULL,
    interview_completed_at timestamp with time zone,
    admin_note text,
    id_document_url text,
    source_channel text DEFAULT 'Web Portal'::text NOT NULL,
    stage text DEFAULT 'Awaiting reviews'::text NOT NULL,
    more_info_requested_at timestamp with time zone,
    more_info_message text,
    locked_fee_amount numeric(10,2),
    profile_picture_url text,
    CONSTRAINT applications_application_status_check CHECK ((application_status = ANY (ARRAY['Draft'::text, 'Submitted'::text, 'Under Review'::text, 'Accepted'::text, 'Rejected'::text]))),
    CONSTRAINT applications_experience_level_check CHECK ((experience_level = ANY (ARRAY['Beginner'::text, 'Some Experience'::text, 'Experienced'::text]))),
    CONSTRAINT applications_interview_status_check CHECK ((interview_status = ANY (ARRAY['Pending'::text, 'Passed'::text, 'Failed'::text]))),
    CONSTRAINT applications_payment_method_check CHECK ((payment_method = ANY (ARRAY['Paystack'::text, 'Nestuge'::text]))),
    CONSTRAINT applications_payment_status_check CHECK ((payment_status = ANY (ARRAY['Pending'::text, 'Successful'::text, 'Failed'::text]))),
    CONSTRAINT applications_risk_level_check CHECK ((risk_level = ANY (ARRAY['Low'::text, 'Medium'::text, 'High'::text]))),
    CONSTRAINT applications_track_check CHECK ((track = ANY (ARRAY['PRODUCT_DESIGNER'::text, 'FRONTEND_DEVELOPER'::text, 'BACKEND_DEVELOPER'::text, 'PRODUCT_MANAGER'::text, 'BUSINESS_ANALYST'::text, 'PROJECT_COORDINATOR'::text, 'PROJECT_MANAGER'::text, 'CYBERSECURITY'::text, 'DATA_ANALYST'::text])))
);

CREATE TABLE public.cms_contents (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    slug text NOT NULL,
    section text NOT NULL,
    title text NOT NULL,
    subtitle text,
    body text,
    media_url text,
    metadata jsonb DEFAULT '{}'::jsonb,
    is_published boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    content_type text DEFAULT 'Blog Post'::text NOT NULL,
    category text DEFAULT 'General'::text NOT NULL,
    author_name text DEFAULT 'PN Africa Team'::text NOT NULL,
    author_id uuid,
    status text DEFAULT 'Draft'::text NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    scheduled_at timestamp with time zone,
    published_at timestamp with time zone,
    review_notes text,
    CONSTRAINT cms_contents_status_check CHECK ((status = ANY (ARRAY['Published'::text, 'Draft'::text, 'Scheduled'::text, 'Needs Review'::text])))
);

CREATE TABLE public.cohort_calendar_events (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    cohort_id uuid NOT NULL,
    title text NOT NULL,
    event_type text NOT NULL,
    event_date timestamp with time zone NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT cohort_calendar_events_event_type_check CHECK ((event_type = ANY (ARRAY['Event'::text, 'Session'::text, 'Deadline'::text, 'Payment'::text])))
);

CREATE TABLE public.cohort_fee_history (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    cohort_id uuid NOT NULL,
    effective_date timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    fee numeric(10,2) NOT NULL,
    application_policy text DEFAULT 'New applications only'::text NOT NULL,
    changed_by text DEFAULT 'Admin'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    old_fee numeric(10,2),
    new_fee numeric(10,2),
    early_bird_fee numeric(10,2),
    early_bird_deadline timestamp with time zone,
    currency text DEFAULT 'NGN'::text NOT NULL,
    application_deposit numeric(10,2) DEFAULT 0.00 NOT NULL,
    instalment_plan text DEFAULT 'Full Payment'::text NOT NULL,
    apply_from_time text DEFAULT '00:00 GMT'::text NOT NULL,
    applies_to text DEFAULT 'New applications only'::text NOT NULL,
    reason_for_change text,
    internal_admin_note text,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.cohort_fee_notifications (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    cohort_id uuid NOT NULL,
    recipient_email text,
    recipient_profile_id uuid,
    channels text[] DEFAULT ARRAY['email'::text, 'in-app'::text] NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    status text DEFAULT 'Queued'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT cohort_fee_notifications_status_check CHECK ((status = ANY (ARRAY['Queued'::text, 'Sent'::text, 'Failed'::text])))
);

CREATE TABLE public.cohorts (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    project_deadline timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    fee_amount numeric(10,2) DEFAULT 45000.00 NOT NULL,
    max_capacity integer DEFAULT 100 NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    programme text,
    application_deadline timestamp with time zone,
    programme_lead text,
    lead_mentor_id uuid,
    current_phase text DEFAULT 'Active Learning'::text NOT NULL,
    attendance_average_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    employer_sponsored_projects_count integer DEFAULT 0 NOT NULL,
    next_milestone_review_date timestamp with time zone,
    final_showcase_date timestamp with time zone,
    early_bird_fee numeric(10,2),
    early_bird_deadline timestamp with time zone,
    fee_active boolean DEFAULT true NOT NULL,
    application_deposit numeric(10,2) DEFAULT 0.00 NOT NULL,
    instalment_plan text DEFAULT 'Full Payment'::text NOT NULL,
    applies_to text DEFAULT 'New applications only'::text NOT NULL,
    effective_since timestamp with time zone DEFAULT timezone('utc'::text, now()),
    currency text DEFAULT 'NGN'::text NOT NULL,
    apply_from_time text DEFAULT '00:00 GMT'::text NOT NULL,
    default_for_future_cohorts boolean DEFAULT false NOT NULL,
    fee_reason text,
    fee_internal_note text,
    CONSTRAINT cohorts_status_check CHECK ((status = ANY (ARRAY['Active'::text, 'Upcoming'::text, 'Completed'::text])))
);

CREATE TABLE public.curriculum_modules (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    cohort_id uuid NOT NULL,
    title text NOT NULL,
    order_index integer NOT NULL,
    status text DEFAULT 'Upcoming'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT curriculum_modules_status_check CHECK ((status = ANY (ARRAY['Completed'::text, 'In Progress'::text, 'Upcoming'::text])))
);

CREATE TABLE public.employer_jobs (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    employer_id uuid NOT NULL,
    cohort_id uuid,
    title text NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    candidates_under_review integer DEFAULT 0 NOT NULL,
    successful_placements integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT employer_jobs_status_check CHECK ((status = ANY (ARRAY['Active'::text, 'Closed'::text])))
);

CREATE TABLE public.employers (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid,
    company_name text NOT NULL,
    company_email text NOT NULL,
    industry text,
    website text,
    verification_status text DEFAULT 'Pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT employers_verification_status_check CHECK ((verification_status = ANY (ARRAY['Pending'::text, 'Verified'::text, 'Rejected'::text])))
);

CREATE TABLE public.learning_resources (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    title text NOT NULL,
    description text,
    file_type text NOT NULL,
    file_url text NOT NULL,
    pages_count integer,
    duration_mins integer,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    audience text DEFAULT 'applicant'::text NOT NULL,
    category text DEFAULT 'General'::text NOT NULL,
    CONSTRAINT learning_resources_audience_check CHECK ((audience = ANY (ARRAY['applicant'::text, 'mentor'::text]))),
    CONSTRAINT learning_resources_file_type_check CHECK ((file_type = ANY (ARRAY['pdf'::text, 'doc'::text, 'mp4'::text, 'video'::text, 'link'::text])))
);

CREATE TABLE public.mentee_private_notes (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentee_id uuid NOT NULL,
    mentor_id uuid NOT NULL,
    note text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.mentee_submissions (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    mentee_id uuid NOT NULL,
    project_id uuid,
    title text NOT NULL,
    submission_url text,
    status text DEFAULT 'Pending Review'::text NOT NULL,
    review_feedback text,
    submitted_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    reviewed_at timestamp with time zone,
    due_at timestamp with time zone DEFAULT (timezone('utc'::text, now()) + '3 days'::interval),
    review_criteria jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT mentee_submissions_status_check CHECK ((status = ANY (ARRAY['Pending Review'::text, 'Reviewed'::text, 'Validated'::text, 'Changes Requested'::text])))
);

CREATE TABLE public.mentor_activities (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    activity_title text NOT NULL,
    activity_type text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT mentor_activities_activity_type_check CHECK ((activity_type = ANY (ARRAY['Meeting'::text, 'Review'::text, 'Feedback'::text, 'Validation'::text])))
);

CREATE TABLE public.mentor_applications (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid,
    first_name text NOT NULL,
    last_name text NOT NULL,
    email text NOT NULL,
    phone_number text NOT NULL,
    country text NOT NULL,
    state text,
    profession text NOT NULL,
    years_of_experience integer DEFAULT 1 NOT NULL,
    weekly_availability_hours integer DEFAULT 6 NOT NULL,
    linkedin_link text,
    portfolio_link text,
    resume_url text,
    bio text,
    reference_code text,
    application_status text DEFAULT 'Under Review'::text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT mentor_applications_application_status_check CHECK ((application_status = ANY (ARRAY['Submitted'::text, 'Under Review'::text, 'Accepted'::text, 'Rejected'::text])))
);

CREATE TABLE public.mentor_availability (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    available_date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    timezone text DEFAULT 'WAT'::text NOT NULL,
    is_booked boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.mentor_broadcasts (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    message text NOT NULL,
    recipients_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.mentor_invitations (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    area_of_expertise text NOT NULL,
    cohort_id uuid,
    cohort_name text,
    invite_token text NOT NULL,
    registration_url text NOT NULL,
    status text DEFAULT 'Invited'::text NOT NULL,
    invited_by text DEFAULT 'Admin'::text NOT NULL,
    invited_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    accepted_at timestamp with time zone,
    CONSTRAINT mentor_invitations_status_check CHECK ((status = ANY (ARRAY['Invited'::text, 'Accepted'::text, 'Expired'::text])))
);

CREATE TABLE public.mentor_notes (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    note text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.mentor_ratings (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    mentee_id uuid NOT NULL,
    rating smallint NOT NULL,
    comment text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT mentor_ratings_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

CREATE TABLE public.mentor_sessions (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    session_title text NOT NULL,
    session_date timestamp with time zone NOT NULL,
    status text DEFAULT 'Scheduled'::text NOT NULL,
    meeting_link text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT mentor_sessions_status_check CHECK ((status = ANY (ARRAY['Scheduled'::text, 'In Session'::text, 'Completed'::text, 'Cancelled'::text])))
);

CREATE TABLE public.mentor_weekly_hours (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    mentor_id uuid NOT NULL,
    day_of_week smallint NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    enabled boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT mentor_weekly_hours_check CHECK (((NOT enabled) OR ((start_time IS NOT NULL) AND (end_time IS NOT NULL) AND (start_time < end_time)))),
    CONSTRAINT mentor_weekly_hours_day_of_week_check CHECK (((day_of_week >= 1) AND (day_of_week <= 7)))
);

CREATE TABLE public.mentors (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    profession text NOT NULL,
    bio text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    verification_status text DEFAULT 'Approved'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    max_capacity integer DEFAULT 10 NOT NULL,
    rating numeric(3,2) DEFAULT 4.80 NOT NULL,
    ratings_count integer DEFAULT 0 NOT NULL,
    last_active_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    country text,
    state text,
    years_of_experience integer DEFAULT 1 NOT NULL,
    weekly_availability_hours integer DEFAULT 6 NOT NULL,
    linkedin_url text,
    portfolio_url text,
    links_verified boolean DEFAULT false NOT NULL,
    cv_url text,
    id_doc_url text,
    reference_doc_url text,
    documents_checked boolean DEFAULT false NOT NULL,
    assigned_team_id uuid,
    next_capacity_review_at timestamp with time zone,
    last_office_hours_at timestamp with time zone,
    last_office_hours_window text,
    last_accepted_mentee_at timestamp with time zone,
    previous_rating numeric(3,2),
    rating_updated_at timestamp with time zone,
    verified_by text,
    verified_at timestamp with time zone,
    weekly_capacity integer DEFAULT 10 NOT NULL,
    show_profile_to_mentees boolean DEFAULT true NOT NULL,
    CONSTRAINT mentors_verification_status_check CHECK ((verification_status = ANY (ARRAY['Pending'::text, 'Approved'::text, 'Rejected'::text]))),
    CONSTRAINT mentors_weekly_capacity_check CHECK ((weekly_capacity > 0))
);

CREATE TABLE public.messages (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    sender_id uuid NOT NULL,
    recipient_id uuid NOT NULL,
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.notifications (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    type text NOT NULL,
    is_read boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT notifications_type_check CHECK ((type = ANY (ARRAY['payment'::text, 'cohort'::text, 'mentor'::text, 'pna_info'::text, 'general'::text])))
);

CREATE TABLE public.onboarding_checklist (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    step_title text NOT NULL,
    step_description text,
    step_order integer NOT NULL,
    is_completed boolean DEFAULT false,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.password_reset_tokens (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    email text NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.payments (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    cohort_id uuid,
    payment_title text NOT NULL,
    amount_paid numeric(10,2) NOT NULL,
    payment_method text NOT NULL,
    status text DEFAULT 'Successful'::text NOT NULL,
    reference text,
    receipt_url text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    refund_amount numeric(10,2) DEFAULT 0.00 NOT NULL,
    programme text,
    reconciliation_status text DEFAULT 'Pending'::text NOT NULL,
    refund_status text,
    refund_reason text,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    currency text DEFAULT 'NGN'::text NOT NULL,
    payment_type text DEFAULT 'Full'::text NOT NULL,
    gateway_fee numeric(10,2) DEFAULT 0.00 NOT NULL,
    billing_country text DEFAULT 'Nigeria'::text NOT NULL,
    receipt_id text,
    refund_eligible_until timestamp with time zone,
    CONSTRAINT payments_payment_method_check CHECK ((payment_method = ANY (ARRAY['Paystack'::text, 'Stripe'::text, 'Paypal'::text, 'Debit Card'::text]))),
    CONSTRAINT payments_payment_type_check CHECK ((payment_type = ANY (ARRAY['Full'::text, 'Half'::text]))),
    CONSTRAINT payments_reconciliation_status_check CHECK ((reconciliation_status = ANY (ARRAY['Reconciled'::text, 'Need Review'::text, 'Open'::text, 'Pending'::text]))),
    CONSTRAINT payments_refund_status_check CHECK ((refund_status = ANY (ARRAY['Pending'::text, 'Approved'::text, 'Rejected'::text]))),
    CONSTRAINT payments_status_check CHECK ((status = ANY (ARRAY['Successful'::text, 'Unsuccessful'::text, 'Pending'::text])))
);

CREATE TABLE public.platform_settings (
    id text DEFAULT 'default'::text NOT NULL,
    active_section text DEFAULT 'General'::text NOT NULL,
    platform_name text DEFAULT 'PN Africa'::text NOT NULL,
    primary_brand_color text DEFAULT '#0F172A'::text NOT NULL,
    manual_bank_transfer_enabled boolean DEFAULT true NOT NULL,
    payment_methods_connected boolean DEFAULT true NOT NULL,
    payment_mode text DEFAULT 'Live'::text NOT NULL,
    refund_approval_mode text DEFAULT 'Manual Admin Approval'::text NOT NULL,
    automatic_payment_receipts boolean DEFAULT true NOT NULL,
    email_templates_count integer DEFAULT 8 NOT NULL,
    application_reminders_enabled boolean DEFAULT true NOT NULL,
    mentor_reminders_enabled boolean DEFAULT true NOT NULL,
    employer_updates_enabled boolean DEFAULT true NOT NULL,
    sms_delivery_enabled boolean DEFAULT false NOT NULL,
    two_factor_required_for_admins boolean DEFAULT true NOT NULL,
    session_timeout_minutes integer DEFAULT 60 NOT NULL,
    audit_log_retention_months integer DEFAULT 12 NOT NULL,
    data_requests_exported_count integer DEFAULT 0 NOT NULL,
    data_requests_deleted_count integer DEFAULT 0 NOT NULL,
    privacy_policy_last_updated timestamp with time zone DEFAULT timezone('utc'::text, now()),
    maintenance_mode_enabled boolean DEFAULT false NOT NULL,
    updated_by text DEFAULT 'Admin'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    email text NOT NULL,
    role text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    avatar_url text,
    is_active boolean DEFAULT true,
    status text DEFAULT 'Active'::text NOT NULL,
    last_login_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    phone_number text,
    location text,
    email_verified boolean DEFAULT true NOT NULL,
    phone_verified boolean DEFAULT false NOT NULL,
    registration_source text DEFAULT 'Applicant Form'::text NOT NULL,
    last_password_change_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    active_sessions_count integer DEFAULT 1 NOT NULL,
    two_factor_enabled boolean DEFAULT false NOT NULL,
    two_factor_method text,
    access_type text DEFAULT 'Standard'::text NOT NULL,
    active_security_warnings text[] DEFAULT ARRAY[]::text[] NOT NULL,
    last_device text DEFAULT 'Desktop Browser'::text NOT NULL,
    admin_notes text,
    CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['Applicant'::text, 'Mentor'::text, 'Employer'::text, 'Admin'::text]))),
    CONSTRAINT profiles_status_check CHECK ((status = ANY (ARRAY['Active'::text, 'Suspended'::text, 'Unavailable'::text])))
);

CREATE TABLE public.project_deliverables (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    project_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    is_completed boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.project_mentor_feedback (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    project_id uuid NOT NULL,
    team_id uuid NOT NULL,
    mentor_id uuid NOT NULL,
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.projects (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    image_url text,
    cohort_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    employer_id uuid,
    mentor_id uuid,
    team_id uuid,
    progress_percentage numeric(5,2) DEFAULT 0.00 NOT NULL,
    deadline timestamp with time zone,
    review_status text DEFAULT 'On track'::text NOT NULL,
    health_status text DEFAULT 'Healthy'::text NOT NULL,
    completed_at timestamp with time zone,
    completed_on_time boolean,
    is_active boolean DEFAULT true NOT NULL,
    project_instruction text,
    research_report text,
    user_flow text,
    hifi_prototype_url text,
    tests_and_descriptions text,
    success_metrics_pct numeric(5,2) DEFAULT 0.00 NOT NULL,
    current_milestone text DEFAULT 'Usability Testing'::text NOT NULL,
    next_review_at timestamp with time zone,
    CONSTRAINT projects_health_status_check CHECK ((health_status = ANY (ARRAY['Healthy'::text, 'At risk'::text, 'Critical'::text]))),
    CONSTRAINT projects_review_status_check CHECK ((review_status = ANY (ARRAY['On track'::text, 'At risk'::text, 'Approve'::text])))
);

CREATE TABLE public.referrals (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    referrer_id uuid NOT NULL,
    referred_email text NOT NULL,
    referred_profile_id uuid,
    status text DEFAULT 'Pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT referrals_status_check CHECK ((status = ANY (ARRAY['Pending'::text, 'Joined'::text])))
);

CREATE TABLE public.support_faqs (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    question text NOT NULL,
    answer text NOT NULL,
    order_index integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.support_tickets (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    status text DEFAULT 'Open'::text NOT NULL,
    admin_reply text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT support_tickets_status_check CHECK ((status = ANY (ARRAY['Open'::text, 'In Progress'::text, 'Resolved'::text])))
);

CREATE TABLE public.tasks (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    title text NOT NULL,
    description text,
    team_id uuid NOT NULL,
    deadline timestamp with time zone NOT NULL,
    status text DEFAULT 'Pending'::text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT tasks_status_check CHECK ((status = ANY (ARRAY['Pending'::text, 'In Progress'::text, 'Completed'::text])))
);

CREATE TABLE public.team_files (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    team_id uuid NOT NULL,
    uploader_id uuid NOT NULL,
    file_name text NOT NULL,
    file_url text NOT NULL,
    file_type text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.teams (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    cohort_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.tracks (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    code text NOT NULL,
    label text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.user_activity_logs (
    id uuid DEFAULT uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    action_label text NOT NULL,
    location text,
    device text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE ONLY public.admin_audit_logs
    ADD CONSTRAINT admin_audit_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admin_login_tokens
    ADD CONSTRAINT admin_login_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admin_login_tokens
    ADD CONSTRAINT admin_login_tokens_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY public.admin_notification_broadcasts
    ADD CONSTRAINT admin_notification_broadcasts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admin_notification_templates
    ADD CONSTRAINT admin_notification_templates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admin_reports
    ADD CONSTRAINT admin_reports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admin_scheduled_reports
    ADD CONSTRAINT admin_scheduled_reports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_badges
    ADD CONSTRAINT applicant_badges_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_balances
    ADD CONSTRAINT applicant_balances_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_balances
    ADD CONSTRAINT applicant_balances_profile_id_key UNIQUE (profile_id);

ALTER TABLE ONLY public.applicant_certificates
    ADD CONSTRAINT applicant_certificates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_certificates
    ADD CONSTRAINT applicant_certificates_profile_id_cohort_id_key UNIQUE (profile_id, cohort_id);

ALTER TABLE ONLY public.applicant_details
    ADD CONSTRAINT applicant_details_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_details
    ADD CONSTRAINT applicant_details_profile_id_key UNIQUE (profile_id);

ALTER TABLE ONLY public.applicant_progress_history
    ADD CONSTRAINT applicant_progress_history_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_projects
    ADD CONSTRAINT applicant_projects_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_projects
    ADD CONSTRAINT applicant_projects_profile_id_project_id_key UNIQUE (profile_id, project_id);

ALTER TABLE ONLY public.applicant_settings
    ADD CONSTRAINT applicant_settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applicant_settings
    ADD CONSTRAINT applicant_settings_profile_id_key UNIQUE (profile_id);

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_profile_id_key UNIQUE (profile_id);

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_reference_code_key UNIQUE (reference_code);

ALTER TABLE ONLY public.cms_contents
    ADD CONSTRAINT cms_contents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cms_contents
    ADD CONSTRAINT cms_contents_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.cohort_calendar_events
    ADD CONSTRAINT cohort_calendar_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cohort_fee_history
    ADD CONSTRAINT cohort_fee_history_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cohort_fee_notifications
    ADD CONSTRAINT cohort_fee_notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cohorts
    ADD CONSTRAINT cohorts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.curriculum_modules
    ADD CONSTRAINT curriculum_modules_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.employer_jobs
    ADD CONSTRAINT employer_jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.employers
    ADD CONSTRAINT employers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.employers
    ADD CONSTRAINT employers_profile_id_key UNIQUE (profile_id);

ALTER TABLE ONLY public.learning_resources
    ADD CONSTRAINT learning_resources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentee_private_notes
    ADD CONSTRAINT mentee_private_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentee_submissions
    ADD CONSTRAINT mentee_submissions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_activities
    ADD CONSTRAINT mentor_activities_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_applications
    ADD CONSTRAINT mentor_applications_email_key UNIQUE (email);

ALTER TABLE ONLY public.mentor_applications
    ADD CONSTRAINT mentor_applications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_applications
    ADD CONSTRAINT mentor_applications_reference_code_key UNIQUE (reference_code);

ALTER TABLE ONLY public.mentor_availability
    ADD CONSTRAINT mentor_availability_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_broadcasts
    ADD CONSTRAINT mentor_broadcasts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_invitations
    ADD CONSTRAINT mentor_invitations_invite_token_key UNIQUE (invite_token);

ALTER TABLE ONLY public.mentor_invitations
    ADD CONSTRAINT mentor_invitations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_notes
    ADD CONSTRAINT mentor_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_ratings
    ADD CONSTRAINT mentor_ratings_mentor_id_mentee_id_key UNIQUE (mentor_id, mentee_id);

ALTER TABLE ONLY public.mentor_ratings
    ADD CONSTRAINT mentor_ratings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_sessions
    ADD CONSTRAINT mentor_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentor_weekly_hours
    ADD CONSTRAINT mentor_weekly_hours_mentor_id_day_of_week_key UNIQUE (mentor_id, day_of_week);

ALTER TABLE ONLY public.mentor_weekly_hours
    ADD CONSTRAINT mentor_weekly_hours_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mentors
    ADD CONSTRAINT mentors_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.onboarding_checklist
    ADD CONSTRAINT onboarding_checklist_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_reference_key UNIQUE (reference);

ALTER TABLE ONLY public.platform_settings
    ADD CONSTRAINT platform_settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_email_key UNIQUE (email);

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.project_deliverables
    ADD CONSTRAINT project_deliverables_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.project_mentor_feedback
    ADD CONSTRAINT project_mentor_feedback_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.support_faqs
    ADD CONSTRAINT support_faqs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.team_files
    ADD CONSTRAINT team_files_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tracks
    ADD CONSTRAINT tracks_code_key UNIQUE (code);

ALTER TABLE ONLY public.tracks
    ADD CONSTRAINT tracks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.user_activity_logs
    ADD CONSTRAINT user_activity_logs_pkey PRIMARY KEY (id);

CREATE INDEX applicant_progress_history_profile_idx ON public.applicant_progress_history USING btree (profile_id, recorded_at);

CREATE UNIQUE INDEX applications_email_cohort_unique_idx ON public.applications USING btree (lower(email), cohort_id) WHERE (cohort_id IS NOT NULL);

CREATE TRIGGER applicant_progress_history_trg AFTER INSERT OR UPDATE OF completion_percentage ON public.applicant_details FOR EACH ROW EXECUTE FUNCTION public.log_applicant_progress();

ALTER TABLE ONLY public.admin_audit_logs
    ADD CONSTRAINT admin_audit_logs_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicant_badges
    ADD CONSTRAINT applicant_badges_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicant_badges
    ADD CONSTRAINT applicant_badges_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_balances
    ADD CONSTRAINT applicant_balances_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicant_balances
    ADD CONSTRAINT applicant_balances_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_certificates
    ADD CONSTRAINT applicant_certificates_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_certificates
    ADD CONSTRAINT applicant_certificates_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_details
    ADD CONSTRAINT applicant_details_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicant_details
    ADD CONSTRAINT applicant_details_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicant_details
    ADD CONSTRAINT applicant_details_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_details
    ADD CONSTRAINT applicant_details_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicant_details
    ADD CONSTRAINT applicant_details_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicant_progress_history
    ADD CONSTRAINT applicant_progress_history_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_projects
    ADD CONSTRAINT applicant_projects_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_projects
    ADD CONSTRAINT applicant_projects_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applicant_settings
    ADD CONSTRAINT applicant_settings_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cms_contents
    ADD CONSTRAINT cms_contents_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cohort_calendar_events
    ADD CONSTRAINT cohort_calendar_events_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cohort_fee_history
    ADD CONSTRAINT cohort_fee_history_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cohort_fee_notifications
    ADD CONSTRAINT cohort_fee_notifications_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cohort_fee_notifications
    ADD CONSTRAINT cohort_fee_notifications_recipient_profile_id_fkey FOREIGN KEY (recipient_profile_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cohorts
    ADD CONSTRAINT cohorts_lead_mentor_id_fkey FOREIGN KEY (lead_mentor_id) REFERENCES public.mentors(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.curriculum_modules
    ADD CONSTRAINT curriculum_modules_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.employer_jobs
    ADD CONSTRAINT employer_jobs_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.employer_jobs
    ADD CONSTRAINT employer_jobs_employer_id_fkey FOREIGN KEY (employer_id) REFERENCES public.employers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.employers
    ADD CONSTRAINT employers_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentee_private_notes
    ADD CONSTRAINT mentee_private_notes_mentee_id_fkey FOREIGN KEY (mentee_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentee_private_notes
    ADD CONSTRAINT mentee_private_notes_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentee_submissions
    ADD CONSTRAINT mentee_submissions_mentee_id_fkey FOREIGN KEY (mentee_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentee_submissions
    ADD CONSTRAINT mentee_submissions_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentee_submissions
    ADD CONSTRAINT mentee_submissions_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.mentor_activities
    ADD CONSTRAINT mentor_activities_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_applications
    ADD CONSTRAINT mentor_applications_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.mentor_availability
    ADD CONSTRAINT mentor_availability_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_broadcasts
    ADD CONSTRAINT mentor_broadcasts_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_invitations
    ADD CONSTRAINT mentor_invitations_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.mentor_notes
    ADD CONSTRAINT mentor_notes_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_notes
    ADD CONSTRAINT mentor_notes_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_ratings
    ADD CONSTRAINT mentor_ratings_mentee_id_fkey FOREIGN KEY (mentee_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_ratings
    ADD CONSTRAINT mentor_ratings_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_sessions
    ADD CONSTRAINT mentor_sessions_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_sessions
    ADD CONSTRAINT mentor_sessions_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentor_weekly_hours
    ADD CONSTRAINT mentor_weekly_hours_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mentors
    ADD CONSTRAINT mentors_assigned_team_id_fkey FOREIGN KEY (assigned_team_id) REFERENCES public.teams(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.mentors
    ADD CONSTRAINT mentors_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.onboarding_checklist
    ADD CONSTRAINT onboarding_checklist_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project_deliverables
    ADD CONSTRAINT project_deliverables_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project_mentor_feedback
    ADD CONSTRAINT project_mentor_feedback_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project_mentor_feedback
    ADD CONSTRAINT project_mentor_feedback_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project_mentor_feedback
    ADD CONSTRAINT project_mentor_feedback_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_employer_id_fkey FOREIGN KEY (employer_id) REFERENCES public.employers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentors(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_referred_profile_id_fkey FOREIGN KEY (referred_profile_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_referrer_id_fkey FOREIGN KEY (referrer_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.team_files
    ADD CONSTRAINT team_files_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.team_files
    ADD CONSTRAINT team_files_uploader_id_fkey FOREIGN KEY (uploader_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_cohort_id_fkey FOREIGN KEY (cohort_id) REFERENCES public.cohorts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_activity_logs
    ADD CONSTRAINT user_activity_logs_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

CREATE POLICY "Admins and owners can view mentor applications" ON public.mentor_applications FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can view audit logs" ON public.admin_audit_logs FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow users to update their own profile" ON public.profiles FOR UPDATE USING ((auth.uid() = id));

CREATE POLICY "Allow users to view their own profile" ON public.profiles FOR SELECT USING ((auth.uid() = id));

CREATE POLICY "Anyone can create or update draft applications" ON public.applications FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Anyone can read published CMS content" ON public.cms_contents FOR SELECT TO anon, authenticated USING ((is_published = true));

CREATE POLICY "Anyone can submit a mentor application" ON public.mentor_applications FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Anyone can view active tracks" ON public.tracks FOR SELECT TO anon, authenticated USING ((is_active = true));

CREATE POLICY "Anyone can view cohorts" ON public.cohorts FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Applicants can update own application draft" ON public.applications FOR UPDATE TO anon, authenticated USING (true);

CREATE POLICY "Authenticated users can view FAQs" ON public.support_faqs FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view active employer jobs" ON public.employer_jobs FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view cohort calendar events" ON public.cohort_calendar_events FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view curriculum modules" ON public.curriculum_modules FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view deliverables" ON public.project_deliverables FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view learning resources" ON public.learning_resources FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view mentor availability" ON public.mentor_availability FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view mentor feedback" ON public.project_mentor_feedback FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view verified employers" ON public.employers FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable read access for authenticated users on cohorts" ON public.cohorts FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable read access for authenticated users on mentors" ON public.mentors FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable read access for authenticated users on projects" ON public.projects FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable read access for authenticated users on teams" ON public.teams FOR SELECT TO authenticated USING (true);

CREATE POLICY "Mentees can insert private notes to mentor" ON public.mentee_private_notes FOR INSERT TO authenticated WITH CHECK ((auth.uid() = mentee_id));

CREATE POLICY "Mentees can insert submissions" ON public.mentee_submissions FOR INSERT TO authenticated WITH CHECK ((auth.uid() = mentee_id));

CREATE POLICY "Mentors and mentees can view relevant submissions" ON public.mentee_submissions FOR SELECT TO authenticated USING (true);

CREATE POLICY "Mentors can update submissions" ON public.mentee_submissions FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Mentors can view own activities" ON public.mentor_activities FOR SELECT TO authenticated USING (true);

CREATE POLICY "Mentors can view private notes addressed to them" ON public.mentee_private_notes FOR SELECT TO authenticated USING (true);

CREATE POLICY "Team members can insert shared team files" ON public.team_files FOR INSERT TO authenticated WITH CHECK ((auth.uid() = uploader_id));

CREATE POLICY "Team members can view shared team files" ON public.team_files FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can create support tickets" ON public.support_tickets FOR INSERT TO authenticated WITH CHECK ((auth.uid() = profile_id));

CREATE POLICY "Users can insert messages" ON public.messages FOR INSERT TO authenticated WITH CHECK ((auth.uid() = sender_id));

CREATE POLICY "Users can insert own applicant settings" ON public.applicant_settings FOR INSERT TO authenticated WITH CHECK ((auth.uid() = profile_id));

CREATE POLICY "Users can insert own payments" ON public.payments FOR INSERT TO authenticated WITH CHECK ((auth.uid() = profile_id));

CREATE POLICY "Users can insert own referrals" ON public.referrals FOR INSERT TO authenticated WITH CHECK ((auth.uid() = referrer_id));

CREATE POLICY "Users can update own applicant settings" ON public.applicant_settings FOR UPDATE TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can update own onboarding checklist" ON public.onboarding_checklist FOR UPDATE TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can update own project status" ON public.applicant_projects FOR UPDATE TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own applicant details" ON public.applicant_details FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own applicant settings" ON public.applicant_settings FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own application" ON public.applications FOR SELECT TO authenticated USING (((auth.uid() = profile_id) OR (email = (auth.jwt() ->> 'email'::text))));

CREATE POLICY "Users can view own assigned projects" ON public.applicant_projects FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own badges" ON public.applicant_badges FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own balances" ON public.applicant_balances FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own certificates" ON public.applicant_certificates FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own mentor notes" ON public.mentor_notes FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own mentor sessions" ON public.mentor_sessions FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own messages" ON public.messages FOR SELECT TO authenticated USING (((auth.uid() = sender_id) OR (auth.uid() = recipient_id)));

CREATE POLICY "Users can view own notifications" ON public.notifications FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own onboarding checklist" ON public.onboarding_checklist FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own payments" ON public.payments FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view own referrals" ON public.referrals FOR SELECT TO authenticated USING ((auth.uid() = referrer_id));

CREATE POLICY "Users can view own support tickets" ON public.support_tickets FOR SELECT TO authenticated USING ((auth.uid() = profile_id));

CREATE POLICY "Users can view team tasks" ON public.tasks FOR SELECT TO authenticated USING (true);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_login_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_notification_broadcasts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_notification_templates ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_scheduled_reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applicant_badges ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applicant_balances ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applicant_certificates ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applicant_details ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applicant_progress_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applicant_projects ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applicant_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.cms_contents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.cohort_calendar_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.cohort_fee_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.cohort_fee_notifications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.cohorts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.curriculum_modules ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.employer_jobs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.employers ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentee_private_notes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentee_submissions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_activities ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_applications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_availability ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_broadcasts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_invitations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_notes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_ratings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentor_weekly_hours ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.onboarding_checklist ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.project_deliverables ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.project_mentor_feedback ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.support_faqs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_files ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_activity_logs ENABLE ROW LEVEL SECURITY;

-- Objects outside the public schema

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "Anyone can upload resumes"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'resumes');

create policy "Anyone can view resumes"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'resumes');

create policy "Anyone can upload avatars"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'avatars');

create policy "Anyone can view avatars"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

-- Starting rows

insert into public.tracks (code, label) values
  ('PRODUCT_DESIGNER', 'Product Designer'),
  ('FRONTEND_DEVELOPER', 'Frontend Developer'),
  ('BACKEND_DEVELOPER', 'Backend Developer'),
  ('PRODUCT_MANAGER', 'Product Manager'),
  ('BUSINESS_ANALYST', 'Business Analyst'),
  ('PROJECT_COORDINATOR', 'Project Coordinator'),
  ('PROJECT_MANAGER', 'Project Manager')
on conflict (code) do nothing;

insert into public.tracks (code, label) values
  ('CYBERSECURITY', 'Cybersecurity'),
  ('DATA_ANALYST', 'Data Analyst')
on conflict (code) do nothing;

insert into public.cohorts (name, start_date, end_date, project_deadline, fee_amount)
select 'Cohort 3 - September 2026', '2026-09-01', '2026-11-30', '2026-11-25 23:59:59+00', 45000.00
where not exists (select 1 from public.cohorts where name = 'Cohort 3 - September 2026');

insert into public.cohorts (name, start_date, end_date, project_deadline, fee_amount)
select 'Cohort 4 - March, 2027', '2027-03-01', '2027-05-31', '2027-05-25 23:59:59+00', 45000.00
where not exists (select 1 from public.cohorts where name = 'Cohort 4 - March, 2027');

insert into public.platform_settings (id)
values ('default')
on conflict (id) do nothing;
`;
