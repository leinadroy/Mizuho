/** Role ini selalu punya akses penuh supaya pengaturan hak akses tidak bisa mengunci semua orang. */
export const SUPER_ROLE = 'Admin';

export interface MenuAccess {
  view: boolean;
  edit: boolean;
}

/** Hak akses user per key menu (lihat menu.ts). */
export type AccessMap = Record<string, MenuAccess>;

export function canView(access: AccessMap, key: string): boolean {
  return Boolean(access[key]?.view);
}

export function canEdit(access: AccessMap, key: string): boolean {
  return Boolean(access[key]?.view && access[key]?.edit);
}

export interface SessionUser {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  roleId: number;
  roleName: string;
}

export interface MeResponse {
  user: SessionUser;
  access: AccessMap;
  /** Role Admin: akses penuh. */
  isSuperRole: boolean;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  user: SessionUser;
}

export interface UserRow {
  id: number;
  fullName: string;
  username: string;
  email: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  roleId: number;
  roleName: string;
}

export interface RoleRow {
  id: number;
  name: string;
  userCount: number;
}

export interface RoleOption {
  id: number;
  name: string;
}

export interface RoleAccessResponse {
  role: RoleOption;
  isSuperRole: boolean;
  userCount: number;
  access: AccessMap;
}
