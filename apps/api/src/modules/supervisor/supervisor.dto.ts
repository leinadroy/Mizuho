import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { ListQueryDto } from '../../common/list-query.dto.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_MSG = 'Format tanggal harus YYYY-MM-DD.';

/** Filter list modul database lama (Supervisor, Cashier, Administrator, Report); tidak semua filter dipakai di setiap endpoint. */
export class SupervisorQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ description: 'branch_id cabang' })
  @IsOptional() @IsString() @MaxLength(10)
  branch?: string;

  @ApiPropertyOptional({ description: 'NIK kolektor (coll_nik)' })
  @IsOptional() @IsString() @MaxLength(20)
  collector?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(30)
  status?: string;

  @ApiPropertyOptional({ example: '2026-10-01' })
  @IsOptional() @Matches(DATE, { message: DATE_MSG }) @IsISO8601({ strict: true }, { message: 'Tanggal tidak valid.' })
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-10-31' })
  @IsOptional() @Matches(DATE, { message: DATE_MSG }) @IsISO8601({ strict: true }, { message: 'Tanggal tidak valid.' })
  dateTo?: string;

  @ApiPropertyOptional({ description: 'Jenis dokumen: CC, SP1, SP2, SP3, SPK' })
  @IsOptional() @IsString() @MaxLength(10)
  docType?: string;

  @ApiPropertyOptional({ description: 'Kode role user lama (user_type), mis. CRC, SPV' })
  @IsOptional() @IsString() @MaxLength(15)
  role?: string;

  @ApiPropertyOptional({ description: 'Jenis foto (label di mc_trn_photo), untuk laporan foto' })
  @IsOptional() @IsString() @MaxLength(100)
  photoType?: string;

  @ApiPropertyOptional({ description: '1 = sudah terkirim, 0 = belum (Approve CC)' })
  @IsOptional() @IsIn(['0', '1'])
  delivered?: string;
}

export class PositionQueryDto extends SupervisorQueryDto {
  @ApiPropertyOptional({ enum: ['last', 'history'], default: 'last' })
  @IsOptional() @IsIn(['last', 'history'])
  mode: 'last' | 'history' = 'last';

  @ApiPropertyOptional({ example: '2026-10-02' })
  @IsOptional() @Matches(DATE, { message: DATE_MSG }) @IsISO8601({ strict: true }, { message: 'Tanggal tidak valid.' })
  date?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 23, default: 0 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(23)
  hourFrom: number = 0;

  @ApiPropertyOptional({ minimum: 1, maximum: 24, default: 24 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24)
  hourTo: number = 24;
}

export class ApproveCcDto {
  @ApiProperty({ description: 'No CC (cc_id / cc_no)' }) @IsString() @MaxLength(50)
  ccId!: string;

  @ApiProperty() @IsString() @MaxLength(50)
  contractNo!: string;
}

export class ApproveSktDto {
  @ApiProperty() @IsString() @MaxLength(60)
  sktNo!: string;

  @ApiProperty() @IsString() @MaxLength(50)
  collateralNo!: string;
}

/** Satu kwitansi: kunci LKH + kontrak (unik di vmf_trn_rvcoll_comment). */
export class ReceiptKeyDto {
  @ApiProperty() @IsString() @MaxLength(50)
  lkhNo!: string;

  @ApiProperty() @IsString() @MaxLength(50)
  contractNo!: string;
}

export class LkhCommentDto {
  @ApiProperty({ description: 'Komentar Supervisor (SPV_comments), minimal WEBMON_SPV_COMMENT_MIN_CHAR karakter' })
  @IsString() @MaxLength(2000)
  spvComment!: string;

  @ApiPropertyOptional({ description: 'Remarks SP (wajib bila ada SP)' }) @IsOptional() @IsString() @MaxLength(255)
  spRemarks?: string;

  @ApiPropertyOptional({ description: 'Remarks SPK (wajib bila ada SPK)' }) @IsOptional() @IsString() @MaxLength(255)
  spkRemarks?: string;
}

export class CancelRequestDto extends ReceiptKeyDto {
  @ApiProperty({ description: 'Catatan batal (cancelled_comments)' }) @IsString() @MaxLength(255)
  @Matches(/\S/, { message: 'Catatan wajib diisi.' })
  comment!: string;
}
