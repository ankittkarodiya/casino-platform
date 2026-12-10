import type { Request } from 'express';
import type { Role } from '@casino/shared';

export interface JwtPayload {
  sub: string;
  role: Role;
  // Which sign-in this token belongs to. A newer sign-in replaces it.
  sid: string;
}

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
}

export type AuthedRequest = Request & { user?: AuthUser };