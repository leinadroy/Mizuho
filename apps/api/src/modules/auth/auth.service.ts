import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { MATRIX_KEYS, SUPER_ROLE, type AccessMap, type LoginResponse, type SessionUser } from '@mizuho/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser, JwtPayload } from './auth.types.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.js';

const withAccess = { role: { include: { access: true } } } satisfies Prisma.UserInclude;
type UserWithAccess = Prisma.UserGetPayload<{ include: typeof withAccess }>;

/** Hak akses efektif role. Role Admin selalu penuh. */
export function accessForRole(role: { name: string; access: { menuKey: string; canEdit: boolean }[] }) {
  const isSuperRole = role.name === SUPER_ROLE;
  const access: AccessMap = {};
  if (isSuperRole) {
    MATRIX_KEYS.forEach((k) => { access[k] = { view: true, edit: true }; });
  } else {
    for (const a of role.access) if (MATRIX_KEYS.includes(a.menuKey)) access[a.menuKey] = { view: true, edit: a.canEdit };
  }
  return { access, isSuperRole };
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  private toSessionUser(u: UserWithAccess): SessionUser {
    return { id: u.id, username: u.username, fullName: u.fullName, email: u.email, roleId: u.roleId, roleName: u.role.name };
  }

  async login(username: string, password: string): Promise<LoginResponse> {
    const u = await this.prisma.user.findUnique({ where: { username: username.trim() }, include: withAccess });
    // Hash tetap dicek walau user tidak ada / nonaktif: waktu respons dan pesan sama, username tidak bisa ditebak.
    const ok = await verifyPassword(password, u?.passwordHash ?? DUMMY_HASH);
    if (!u || !u.isActive || !ok) throw new UnauthorizedException('Username atau password salah.');
    await this.prisma.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
    const accessToken = await this.jwt.signAsync({ sub: u.id } satisfies JwtPayload);
    const { exp } = this.jwt.decode(accessToken) as { exp: number };
    return { accessToken, expiresIn: exp - Math.floor(Date.now() / 1000), user: this.toSessionUser(u) };
  }

  /** Dipanggil JwtAuthGuard di setiap request: user nonaktif / dihapus / ganti role langsung berlaku. */
  async resolveToken(token: string): Promise<AuthUser> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Sesi login tidak valid atau sudah kedaluwarsa.');
    }
    const u = await this.prisma.user.findUnique({ where: { id: payload.sub }, include: withAccess });
    if (!u || !u.isActive) throw new UnauthorizedException('User tidak aktif.');
    return { ...this.toSessionUser(u), ...accessForRole(u.role) };
  }

  async changePassword(userId: number, current: string, next: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(current, u.passwordHash))) throw new BadRequestException('Password lama salah.');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
  }
}
