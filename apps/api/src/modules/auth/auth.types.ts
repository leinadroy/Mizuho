import type { AccessMap, SessionUser } from '@mizuho/shared';

/** User pada request setelah lolos JwtAuthGuard, lengkap dengan hak akses per menu. */
export interface AuthUser extends SessionUser {
  access: AccessMap;
  isSuperRole: boolean;
}

export interface JwtPayload {
  sub: number;
}
