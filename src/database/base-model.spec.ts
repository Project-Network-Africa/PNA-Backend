import { SnakeNamingStrategy, numeric } from './base-model.js';

it('maps properties and constraints to the names Postgres already uses', () => {
  const naming = new SnakeNamingStrategy();
  expect(naming.columnName('showProfileToMentees', '')).toBe(
    'show_profile_to_mentees',
  );
  expect(naming.columnName('x', 'custom')).toBe('custom');
  expect(
    naming.uniqueConstraintName('mentor_ratings', ['mentor_id', 'mentee_id']),
  ).toBe('mentor_ratings_mentor_id_mentee_id_key');
  expect(naming.foreignKeyName('mentors', ['profile_id'])).toBe(
    'mentors_profile_id_fkey',
  );
});

it('reads numeric columns as numbers and keeps null', () => {
  expect(numeric.from('100.50')).toBe(100.5);
  expect(numeric.from(null)).toBeNull();
});
