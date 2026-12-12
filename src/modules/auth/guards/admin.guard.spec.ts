import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../auth.service.js';
import { AdminGuard } from './admin.guard.js';

const SECRET = 'admin-secret';
const jwt = new JwtService({});
const admin = { sub: 'a1', email: 'boss@pna.org', role: 'Admin' };

function run(authorization?: string) {
  const req: any = { headers: { authorization } };
  const guard = new AdminGuard(new AuthService(jwt, {} as any));
  const ctx = { switchToHttp: () => ({ getRequest: () => req }) } as any;
  return guard.canActivate(ctx).then(() => req.user);
}
const bearer = (payload: object, secret = SECRET, options = {}) =>
  `Bearer ${jwt.sign(payload, { secret, ...options })}`;

describe('AdminGuard', () => {
  beforeEach(() => {
    vi.stubEnv('SUPABASE_URL', 'http://localhost');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'x');
    vi.stubEnv('JWT_SECRET', SECRET);
    vi.stubEnv('ADMIN_EMAILS', 'other@pna.org, Boss@pna.org');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('allows a token issued to an allowed admin', async () => {
    await expect(run(bearer(admin))).resolves.toEqual({
      id: 'a1',
      email: 'boss@pna.org',
      role: 'Admin',
    });
  });

  it('rejects missing, forged and expired tokens', async () => {
    for (const header of [
      undefined,
      'Bearer',
      'Bearer junk',
      bearer(admin, 'wrong'),
      bearer(admin, SECRET, { expiresIn: -1 }),
    ]) {
      await expect(run(header)).rejects.toBeInstanceOf(UnauthorizedException);
    }
  });

  it('rejects everything when JWT_SECRET is missing, even the old hard-coded fallback', async () => {
    vi.stubEnv('JWT_SECRET', '');
    await expect(
      run(bearer(admin, 'your_super_secret_jwt_key_here')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a user who only claims Admin in editable metadata', async () => {
    const supabaseToken = {
      ...admin,
      role: 'authenticated',
      user_metadata: { role: 'Admin' },
    };
    await expect(run(bearer(supabaseToken))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects an admin removed from ADMIN_EMAILS before their token expires', async () => {
    vi.stubEnv('ADMIN_EMAILS', 'other@pna.org');
    await expect(run(bearer(admin))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
