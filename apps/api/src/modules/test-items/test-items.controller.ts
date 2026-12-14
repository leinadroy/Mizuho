import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Menu } from '../../common/decorators.js';
import { ListQueryDto } from '../../common/list-query.dto.js';
import { CreateTestItemDto } from './dto/create-test-item.dto.js';
import { TestItemsService } from './test-items.service.js';

/** Endpoint uji baca/tulis SQL Server (halaman /test); butuh hak akses menu "test". */
@ApiTags('test-items')
@ApiBearerAuth()
@Menu('test')
@Controller('test-items')
export class TestItemsController {
  constructor(private readonly service: TestItemsService) {}

  @Get()
  list(@Query() q: ListQueryDto) {
    return this.service.list(q);
  }

  @Post()
  create(@Body() dto: CreateTestItemDto) {
    return this.service.create(dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
