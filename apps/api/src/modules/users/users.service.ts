import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ListResponse, UserRow } from '@mizuho/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ListQueryDto, paginated } from '../../common/list-query.dto.js';
import { hashPassword } from '../auth/password.js';
import type { CreateUserDto, UpdateUserDto } from './users.dto.js';

const SORTABLE: Record<string, (o: Prisma.SortOrder) => Prisma.UserOrderByWithRelationInput> = {
  fullName: (o) => ({ fullName: o }),
  username: (o) => ({ username: o }),
  email: (o) => ({ email: o }),
  isActive: (o) => ({ isActive: o }),
  lastLoginAt: (o) => ({ lastLoginAt: o }),
  roleName: (o) => ({ role: { name: o } }),
};

type UserWithRole = Prisma.UserGetPayload<{ include: { role: true } }>;
const toRow = (u: UserWithRole): UserRow => ({
  id: u.id, fullName: u.fullName, username: u.username, email: u.email, isActive: u.isActive,
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null, roleId: u.roleId, roleName: u.role.name,
});

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: ListQueryDto): Promise<ListResponse<UserRow>> {
    const s = q.search?.trim();
    // Collation default SQL Server tidak membedakan huruf besar/kecil.
    const where: Prisma.UserWhereInput = s
      ? { OR: [{ fullName: { contains: s } }, { username: { contains: s } }, { email: { contains: s } }, { role: { name: { contains: s } } }] }
      : {};
    const orderBy = (SORTABLE[q.sort ?? ''] ?? SORTABLE.fullName)(q.order);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, orderBy: [orderBy, { id: 'asc' }], skip: q.skip, take: q.pageSize, include: { role: true } }),
      this.prisma.user.count({ where }),
    ]);
    return paginated(rows.map(toRow), total, q);
  }

  async get(id: number): Promise<UserRow> {
    const u = await this.prisma.user.findUnique({ where: { id }, include: { role: true } });
    if (!u) throw new NotFoundException('User tidak ditemukan.');
    return toRow(u);
  }

  private async ensureUniqueUsername(username: string, exceptId?: number) {
    const dup = await this.prisma.user.count({ where: { username, ...(exceptId ? { id: { not: exceptId } } : {}) } });
    if (dup) throw new ConflictException('Username sudah dipakai.');
  }

  private async ensureRole(roleId: number) {
    if (!(await this.prisma.role.count({ where: { id: roleId } }))) throw new BadRequestException('Role tidak ditemukan.');
  }

  async create(dto: CreateUserDto): Promise<UserRow> {
    const username = dto.username.trim();
    await this.ensureUniqueUsername(username);
    await this.ensureRole(dto.roleId);
    const u = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(), username, email: dto.email?.trim() || null, roleId: dto.roleId,
        isActive: dto.isActive ?? true, passwordHash: await hashPassword(dto.password),
      },
      include: { role: true },
    });
    return toRow(u);
  }

  async update(id: number, dto: UpdateUserDto, currentUserId: number): Promise<UserRow> {
    await this.get(id);
    if (id === currentUserId && dto.isActive === false) throw new BadRequestException('Tidak bisa menonaktifkan akun sendiri.');
    const data: Prisma.UserUncheckedUpdateInput = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
    if (dto.username !== undefined) {
      data.username = dto.username.trim();
      await this.ensureUniqueUsername(data.username, id);
    }
    if (dto.email !== undefined) data.email = dto.email?.trim() || null;
    if (dto.roleId !== undefined) {
      await this.ensureRole(dto.roleId);
      data.roleId = dto.roleId;
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.password) data.passwordHash = await hashPassword(dto.password);
    const u = await this.prisma.user.update({ where: { id }, data, include: { role: true } });
    return toRow(u);
  }

  async remove(id: number, currentUserId: number) {
    if (id === currentUserId) throw new BadRequestException('Tidak bisa menghapus akun sendiri.');
    await this.get(id);
    await this.prisma.user.delete({ where: { id } });
  }
}
