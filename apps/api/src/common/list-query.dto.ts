import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, type ListResponse } from '@mizuho/shared';

/** Query standar list: pagination, sort, dan search di server (Docs/tech-stack.md). */
export class ListQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: DEFAULT_PAGE_SIZE, maximum: MAX_PAGE_SIZE })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PAGE_SIZE)
  pageSize: number = DEFAULT_PAGE_SIZE;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  sort?: string;

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional() @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'asc';

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  search?: string;

  /** Untuk Prisma `skip` (SQL Server: OFFSET … FETCH NEXT, wajib ada orderBy). */
  get skip() {
    return (this.page - 1) * this.pageSize;
  }
}

export function paginated<T>(data: T[], total: number, q: ListQueryDto): ListResponse<T> {
  return { data, total, page: q.page, pageSize: q.pageSize };
}
