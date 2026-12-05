import type { Request } from 'express';
import type { Role } from '@casino/shared';

export interface JwtPayload {
  sub: string;
  role: Role;
}

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
}

export type AuthedRequest = Request & { user?: AuthUser };