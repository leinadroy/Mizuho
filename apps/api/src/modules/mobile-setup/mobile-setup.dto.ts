import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import type { MobileSettingInput } from '@mizuho/shared';

/** Nilai baru satu parameter; panjang maksimum mengikuti kolom mc_mst_mobile_setup. */
export class MobileSettingDto implements MobileSettingInput {
  @ApiProperty() @IsString() @MaxLength(600)
  value1!: string;

  @ApiProperty() @IsString() @MaxLength(600)
  value2!: string;

  @ApiProperty() @IsString() @MaxLength(255)
  value3!: string;
}
