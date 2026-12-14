import { Injectable, NotFoundException } from '@nestjs/common';
import { TEST_ITEM_SORTS } from '@mizuho/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ListQueryDto, paginated } from '../../common/list-query.dto.js';
import { CreateTestItemDto } from './dto/create-test-item.dto.js';

@Injectable()
export class TestItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: ListQueryDto) {
    const search = q.search?.trim();
    const where: Prisma.TestItemWhereInput = search
      ? { OR: [{ name: { contains: search } }, { note: { contains: search } }] }
      : {};
    const sort = (TEST_ITEM_SORTS as readonly string[]).includes(q.sort ?? '') ? q.sort! : 'id';
    const [data, total] = await this.prisma.$transaction([
      // SQL Server: OFFSET … FETCH NEXT butuh ORDER BY, jadi orderBy selalu diisi.
      this.prisma.testItem.findMany({ where, orderBy: { [sort]: q.order }, skip: q.skip, take: q.pageSize }),
      this.prisma.testItem.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  create(dto: CreateTestItemDto) {
    return this.prisma.testItem.create({
      data: { name: dto.name.trim(), note: dto.note?.trim() || null, amount: dto.amount ?? 0 },
    });
  }

  async remove(id: number) {
    const { count } = await this.prisma.testItem.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException(`Data #${id} tidak ditemukan.`);
  }
}
