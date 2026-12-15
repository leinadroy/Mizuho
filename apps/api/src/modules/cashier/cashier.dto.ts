import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, Max, MaxLength, Min } from 'class-validator';
import { ReceiptKeyDto } from '../supervisor/supervisor.dto.js';

export class ReconcileDto extends ReceiptKeyDto {
  @ApiProperty({ description: 'Uang yang diterima kasir (Cash_Amount)' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Amount harus angka.' }) @Min(0) @Max(999_999_999_999)
  amount!: number;

  @ApiProperty({ description: 'Catatan kasir (Remarks)' }) @IsString() @MaxLength(500)
  note!: string;
}
