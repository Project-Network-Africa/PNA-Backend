import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { MentorGuard } from './mentor.guard.js';

function guardReturning(mentor: any) {
  return new MentorGuard({ findOne: async () => mentor } as any);
}

function ctx(req: any) {
  return { switchToHttp: () => ({ getRequest: () => req }) } as any;
}

describe('MentorGuard', () => {
  it('rejects requests without an authenticated user', async () => {
    await expect(guardReturning(null).canActivate(ctx({}))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects users with no mentors row', async () => {
    await expect(guardReturning(null).canActivate(ctx({ user: { id: 'u1' } }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects inactive or unapproved mentors', async () => {
    const inactive = guardReturning({ id: 'm1', profileId: 'u1', isActive: false, verificationStatus: 'Approved' });
    const pending = guardReturning({ id: 'm1', profileId: 'u1', isActive: true, verificationStatus: 'Pending' });
    await expect(inactive.canActivate(ctx({ user: { id: 'u1' } }))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(pending.canActivate(ctx({ user: { id: 'u1' } }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows approved active mentors and attaches req.mentor', async () => {
    const req: any = { user: { id: 'u1' } };
    const guard = guardReturning({ id: 'm1', profileId: 'u1', isActive: true, verificationStatus: 'Approved' });
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(req.mentor).toEqual({ id: 'm1', profileId: 'u1' });
  });
});
