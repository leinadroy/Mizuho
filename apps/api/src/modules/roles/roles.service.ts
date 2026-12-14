import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { MATRIX_KEYS, SUPER_ROLE, type ListResponse, type RoleAccessResponse, type RoleOption, type RoleRow } from '@mizuho/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ListQueryDto, paginated } from '../../common/list-query.dto.js';
import { accessForRole } from '../auth/auth.service.js';
import type { MenuAccessDto } from './roles.dto.js';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Pilihan role untuk dropdown. */
  options(): Promise<RoleOption[]> {
    return this.prisma.role.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } });
  }

  async list(q: ListQueryDto): Promise<ListResponse<RoleRow>> {
    const s = q.search?.trim();
    const where: Prisma.RoleWhereInput = s ? { name: { contains: s } } : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.role.findMany({
        where, orderBy: [{ name: q.order }, { id: 'asc' }], skip: q.skip, take: q.pageSize,
        include: { _count: { select: { users: true } } },
      }),
      this.prisma.role.count({ where }),
    ]);
    return paginated(rows.map((r) => ({ id: r.id, name: r.name, userCount: r._count.users })), total, q);
  }

  private async ensureUniqueName(name: string, exceptId?: number) {
    if (await this.prisma.role.count({ where: { name, ...(exceptId ? { id: { not: exceptId } } : {}) } })) {
      throw new ConflictException('Nama role sudah dipakai.');
    }
  }

  async create(name: string): Promise<RoleOption> {
    await this.ensureUniqueName(name.trim());
    return this.prisma.role.create({ data: { name: name.trim() }, select: { id: true, name: true } });
  }

  async rename(id: number, name: string): Promise<RoleOption> {
    const role = await this.find(id);
    if (role.name === SUPER_ROLE) throw new BadRequestException(`Role ${SUPER_ROLE} tidak bisa diganti namanya.`);
    if (name.trim() === SUPER_ROLE) throw new BadRequestException(`Nama ${SUPER_ROLE} khusus untuk role akses penuh.`);
    await this.ensureUniqueName(name.trim(), id);
    return this.prisma.role.update({ where: { id }, data: { name: name.trim() }, select: { id: true, name: true } });
  }

  async remove(id: number) {
    const role = await this.find(id);
    if (role.name === SUPER_ROLE) throw new BadRequestException(`Role ${SUPER_ROLE} tidak bisa dihapus.`);
    const users = await this.prisma.user.count({ where: { roleId: id } });
    if (users) throw new BadRequestException(`Role masih dipakai ${users} user. Pindahkan user ke role lain dulu.`);
    await this.prisma.role.delete({ where: { id } }); // AppRoleAccess ikut terhapus (ON DELETE CASCADE)
  }

  async getAccess(roleId: number): Promise<RoleAccessResponse> {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: { access: true, _count: { select: { users: true } } },
    });
    if (!role) throw new NotFoundException('Role tidak ditemukan.');
    const { access, isSuperRole } = accessForRole(role);
    return { role: { id: role.id, name: role.name }, isSuperRole, userCount: role._count.users, access };
  }

  /** Ganti seluruh hak akses role. Key yang tidak dikenal diabaikan; Edit otomatis memberi Lihat. */
  async setAccess(roleId: number, input: Record<string, MenuAccessDto>) {
    await this.find(roleId);
    const rows = MATRIX_KEYS
      .filter((k) => input[k]?.view || input[k]?.edit)
      .map((menuKey) => ({ roleId, menuKey, canEdit: Boolean(input[menuKey].edit) }));
    await this.prisma.$transaction([
      this.prisma.roleAccess.deleteMany({ where: { roleId } }),
      ...(rows.length ? [this.prisma.roleAccess.createMany({ data: rows })] : []),
    ]);
    return this.getAccess(roleId);
  }

  private async find(id: number) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role tidak ditemukan.');
    return role;
  }
}
