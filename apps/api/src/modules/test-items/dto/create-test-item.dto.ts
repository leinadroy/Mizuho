import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import type { CreateTestItem } from '@mizuho/shared';

export class CreateTestItemDto implements CreateTestItem {
  @ApiProperty({ maxLength: 100 })
  @IsString() @IsNotEmpty({ message: 'Nama wajib diisi.' }) @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional() @IsString() @MaxLength(500)
  note?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  amount?: number;
}
