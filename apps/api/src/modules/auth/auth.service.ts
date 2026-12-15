import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { MATRIX_KEYS, SUPER_ROLE, type AccessMap, type LoginResponse, type SessionUser } from '@mizuho/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser, JwtPayload } from './auth.types.js';
import { LegacyLogin, type LegacyUser } from './legacy-login.js';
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
  private readonly logger = new Logger('Auth');

  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly legacy: LegacyLogin) {}

  private toSessionUser(u: UserWithAccess): SessionUser {
    return { id: u.id, username: u.username, fullName: u.fullName, email: u.email, roleId: u.roleId, roleName: u.role.name };
  }

  /**
   * Login (keputusan user 2026-12-16):
   * 1. Cek ke tabel user aplikasi lama (`mc_mst_users`), baca saja. Kalau cocok, akun Mizuho dibuat/diperbarui
   *    (nama, email, role = tipe user lama, salinan password bcrypt untuk cadangan).
   * 2. Bukan user aplikasi lama (mis. admin lokal) → cek ke tabel Mizuho seperti biasa.
   * 3. Database lama tidak bisa dihubungi → cek ke salinan password di Mizuho.
   */
  async login(username: string, password: string): Promise<LoginResponse> {
    const name = username.trim();
    const res = await this.legacy.check(name, password);
    if (res.kind === 'wrong') {
      // Samakan waktu respons dengan jalur bcrypt, supaya username aplikasi lama tidak bisa ditebak dari kecepatan.
      await verifyPassword(password, DUMMY_HASH);
      throw new UnauthorizedException('Username atau password salah.');
    }
    if (res.kind === 'rejected') throw new UnauthorizedException(res.message);
    if (res.kind === 'ok') return this.issue(await this.syncLegacyUser(res.user, password));

    if (res.kind === 'unavailable') this.logger.warn(`Login ${name} memakai salinan password di Mizuho (database lama tidak bisa dihubungi).`);
    const u = await this.prisma.user.findUnique({ where: { username: name }, include: withAccess });
    // Hash tetap dicek walau user tidak ada / nonaktif: waktu respons dan pesan sama, username tidak bisa ditebak.
    const ok = await verifyPassword(password, u?.passwordHash ?? DUMMY_HASH);
    if (!u || !u.isActive || !ok) throw new UnauthorizedException('Username atau password salah.');
    return this.issue(u);
  }

  /** Buat/perbarui akun Mizuho dari user aplikasi lama yang baru saja lolos cek password. */
  private async syncLegacyUser(l: LegacyUser, password: string): Promise<UserWithAccess> {
    const role = await this.prisma.role.upsert({ where: { name: l.userType }, update: {}, create: { name: l.userType } });
    const existing = await this.prisma.user.findUnique({ where: { username: l.userId.slice(0, 50) } });
    // Hash baru hanya kalau password di aplikasi lama sudah berubah (bcrypt lambat).
    const passwordHash = existing && (await verifyPassword(password, existing.passwordHash)) ? existing.passwordHash : await hashPassword(password);
    const data = {
      fullName: (l.name ?? l.userId).slice(0, 100), email: l.email?.slice(0, 100) ?? null,
      roleId: role.id, isActive: true, passwordHash, lastLoginAt: new Date(),
    };
    if (!existing) this.logger.log(`Akun Mizuho dibuat dari user aplikasi lama ${l.userId} (role ${l.userType}).`);
    return existing
      ? this.prisma.user.update({ where: { id: existing.id }, data, include: withAccess })
      : this.prisma.user.create({ data: { username: l.userId.slice(0, 50), ...data }, include: withAccess });
  }

  private async issue(u: UserWithAccess): Promise<LoginResponse> {
    if (!u.lastLoginAt || Date.now() - u.lastLoginAt.getTime() > 1000) {
      await this.prisma.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
    }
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
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });
    // Password user aplikasi lama dicek ke aplikasi lama; mengganti salinan di Mizuho tidak ada gunanya.
    if (await this.legacy.isLegacyUser(u.username, u.role.name)) {
      throw new BadRequestException('Password akun ini diatur di aplikasi lama. Ganti password lewat aplikasi lama.');
    }
    if (!(await verifyPassword(current, u.passwordHash))) throw new BadRequestException('Password lama salah.');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
  }
}
