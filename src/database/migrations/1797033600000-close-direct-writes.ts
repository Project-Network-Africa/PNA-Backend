import { MigrationInterface, QueryRunner } from 'typeorm';

// Let anyone with the public anon key or a login token write these tables through
// Supabase's REST API, skipping the backend: mark themselves paid, accepted, approved or Admin.
// The backend uses the service-role key, which ignores policies.
const POLICIES: [table: string, name: string, definition: string][] = [
  [
    'applications',
    'Anyone can create or update draft applications',
    'for insert to anon, authenticated with check (true)',
  ],
  [
    'applications',
    'Applicants can update own application draft',
    'for update to anon, authenticated using (true)',
  ],
  [
    'profiles',
    'Allow users to update their own profile',
    'for update using (auth.uid() = id)',
  ],
  [
    'payments',
    'Users can insert own payments',
    'for insert to authenticated with check (auth.uid() = profile_id)',
  ],
  [
    'applicant_projects',
    'Users can update own project status',
    'for update to authenticated using (auth.uid() = profile_id)',
  ],
  [
    'mentee_submissions',
    'Mentees can insert submissions',
    'for insert to authenticated with check (auth.uid() = mentee_id)',
  ],
  [
    'mentee_submissions',
    'Mentors can update submissions',
    'for update to authenticated using (true)',
  ],
];

// Role used to be copied from user-supplied signup data
const handleNewUser = (role: string) => `
  create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
  begin
    insert into public.profiles (id, first_name, last_name, email, role)
    values (
      new.id,
      new.raw_user_meta_data ->> 'first_name',
      new.raw_user_meta_data ->> 'last_name',
      new.email,
      ${role}
    );
    return new;
  end;
  $$
`;

export class CloseDirectWrites1797033600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, name] of POLICIES) {
      await queryRunner.query(
        `drop policy if exists "${name}" on public.${table}`,
      );
    }
    // AuthService sets Mentor and Admin itself after signup
    await queryRunner.query(handleNewUser(`'Applicant'`));
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table, name, definition] of POLICIES) {
      await queryRunner.query(
        `create policy "${name}" on public.${table} ${definition}`,
      );
    }
    await queryRunner.query(
      handleNewUser(`coalesce(new.raw_user_meta_data ->> 'role', 'Applicant')`),
    );
  }
}
