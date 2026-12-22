import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmailService } from '../email/email.service.js';
import { AuthService } from './auth.service.js';
import { SubmitMentorApplicationDto } from './dto/auth.dto.js';

const form = {
  fullName: ' Ada Ngozi Okafor ',
  email: 'Ada@Example.com',
  whatsappNumber: '+234 801 234 5678',
  currentRole: 'IT Project Manager / Nakol Pro',
  yearsOfExperience: 8,
  expertise: 'UI UX / Product Design',
  projectImpact: 'Led a redesign',
  motivation: 'Give back',
  weeklyAvailabilityHours: 3,
  timezone: 'GMT+1/Lagos',
  availabilityDuration: '6 months',
  comfortableValidating: true,
  understandsModel: true,
  readyForResponsibility: false,
  linkedinOrPortfolioUrl: 'https://www.linkedin.com/in/ada',
  agreedToTerms: true,
};
const dto = (changes = {}) => plainToInstance(SubmitMentorApplicationDto, { ...form, ...changes });
const invalidFields = async (changes = {}) => (await validate(dto(changes))).map((e) => e.property);

describe('mentor application form', () => {
  beforeEach(() => {
    vi.stubEnv('SUPABASE_URL', 'http://localhost');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'x');
    vi.stubEnv('RESEND_API_KEY', 're_x');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('accepts the form without the two optional answers', async () => {
    expect(await invalidFields()).toEqual([]);
  });

  it.each([
    ['yearsOfExperience', 1],
    ['weeklyAvailabilityHours', 1],
    ['whatsappNumber', '08012345678'],
    ['expertise', 'Astrology'],
    ['linkedinOrPortfolioUrl', 'javascript:alert(1)'],
    ['agreedToTerms', false],
    ['motivation', undefined],
  ])('rejects %s = %s', async (field, value) => {
    expect(await invalidFields({ [field]: value })).toEqual([field]);
  });

  async function submit(changes = {}) {
    let row: any;
    const query: any = {
      upsert: (r: any) => ((row = r), query),
      insert: async () => ({}),
      select: () => query,
      single: async () => ({ data: row }),
    };
    const email = new EmailService();
    const send = vi.spyOn(email, 'sendEmail').mockResolvedValue(undefined as any);
    const service = new AuthService({} as any, email);
    (service as any).supabase = { from: () => query };
    await service.submitMentorApplication(dto(changes));
    return { row, send };
  }

  it('splits the name and files the link under LinkedIn or portfolio', async () => {
    const { row } = await submit();
    expect(row).toMatchObject({ first_name: 'Ada', last_name: 'Ngozi Okafor', email: 'ada@example.com' });
    expect([row.linkedin_link, row.portfolio_link]).toEqual([form.linkedinOrPortfolioUrl, null]);

    const other = (await submit({ linkedinOrPortfolioUrl: 'https://notlinkedin.com/ada' })).row;
    expect([other.linkedin_link, other.portfolio_link]).toEqual([null, 'https://notlinkedin.com/ada']);
  });

  it('escapes answers in the emails', async () => {
    const link = '<a href="https://evil.test">click</a>';
    const { send } = await submit({ fullName: link, motivation: link });
    expect(send).toHaveBeenCalledTimes(3);
    for (const [, , html] of send.mock.calls) expect(html).not.toContain('<a href="https://evil');
  });
});
