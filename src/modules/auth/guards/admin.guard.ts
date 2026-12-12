import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthService } from '../auth.service.js';

// Use on its own, not after JwtAuthGuard: admin tokens come from POST /auth/admin/exchange
// and are signed with JWT_SECRET, while JwtAuthGuard only accepts Supabase's tokens.
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    req.user = await this.authService.verifyAdminToken(
      req.headers.authorization,
    );
    return true;
  }
}
