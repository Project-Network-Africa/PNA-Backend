import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { MentorModelAction } from '../../mentor/models/mentor.model.js';

// Use after JwtAuthGuard. Checks the mentors table (not the JWT role claim, which signup lets users pick)
// and attaches req.mentor = { id, profileId }.
@Injectable()
export class MentorGuard implements CanActivate {
  constructor(private readonly mentors: MentorModelAction) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const userId = req.user?.id;
    if (!userId) throw new UnauthorizedException();

    const mentor = await this.mentors.findOne({ where: { profileId: userId } });

    if (!mentor?.isActive || mentor.verificationStatus !== 'Approved') {
      throw new ForbiddenException('Mentor access only');
    }

    req.mentor = { id: mentor.id, profileId: mentor.profileId };
    return true;
  }
}
