import { Body, Controller, Get, Param, ParseEnumPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { WRITE_SWITCH_FEATURES, type WriteSwitchFeature } from '@mizuho/shared';
import { CurrentUser, Menu } from '../../common/decorators.js';
import { WriteSwitchService } from '../../legacy/write-switch.service.js';
import type { AuthUser } from '../auth/auth.types.js';

export class WriteSwitchDto {
  @ApiProperty({ description: 'true = buka (approve menulis ke database lama), false = kunci' }) @IsBoolean()
  isOpen!: boolean;
}

/** Security → Saklar Approve: buka/kunci approve LKH/CC/SKT (hak ubah menu `write-switches`). */
@ApiTags('write-switches')
@ApiBearerAuth()
@Controller('write-switches')
export class WriteSwitchesController {
  constructor(private readonly switches: WriteSwitchService) {}

  @Get()
  @Menu('write-switches')
  list() {
    return this.switches.list();
  }

  @Put(':feature')
  @Menu('write-switches')
  set(
    @Param('feature', new ParseEnumPipe(Object.fromEntries(WRITE_SWITCH_FEATURES.map((f) => [f, f])))) feature: WriteSwitchFeature,
    @Body() body: WriteSwitchDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.switches.set(feature, body.isOpen, user.username);
  }
}
