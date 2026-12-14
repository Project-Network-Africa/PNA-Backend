import {
  AdminLoginToken,
  AdminLoginTokenModelAction,
} from './admin-login-token.model.js';
import {
  PasswordResetToken,
  PasswordResetTokenModelAction,
} from './password-reset-token.model.js';
import { Profile, ProfileModelAction } from './profile.model.js';

export const authEntities = [AdminLoginToken, PasswordResetToken, Profile];

export const authModelActions = [
  AdminLoginTokenModelAction,
  PasswordResetTokenModelAction,
  ProfileModelAction,
];
