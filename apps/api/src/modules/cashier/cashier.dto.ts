import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsNumber, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class ReconcileItemDto {
  @ApiProperty() @IsString() @MaxLength(50)
  contractNo!: string;

  @ApiProperty({ description: 'Jumlah dari kasir (diff_value)' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Jumlah harus angka.' }) @Min(0) @Max(2_000_000_000)
  corrAmount!: number;

  @ApiProperty({ description: 'Catatan (Remarks); wajib bila jumlah beda dengan kwitansi' }) @IsString() @MaxLength(255)
  note!: string;
}

/** Rekon satu LKH: semua kwitansinya sekaligus. */
export class ReconcileLkhDto {
  @ApiProperty() @IsString() @MaxLength(50)
  lkhNo!: string;

  @ApiProperty({ type: [ReconcileItemDto] }) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500)
  @ValidateNested({ each: true }) @Type(() => ReconcileItemDto)
  items!: ReconcileItemDto[];
}
