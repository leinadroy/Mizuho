import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { ReceiptKeyDto } from '../supervisor/supervisor.dto.js';
import type { ArhProfileInput, LegacyUserCreate, LegacyUserInput } from '@mizuho/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ArhCollectorsDto {
  @ApiProperty({ type: [String], description: 'NIK kolektor (coll_nik) yang dipegang ARH ini; yang tidak ada di daftar dilepas.' })
  @IsArray() @ArrayMaxSize(500) @IsString({ each: true }) @MaxLength(20, { each: true })
  collectorNiks!: string[];
}

/** Edit data karyawan ARH; panjang maksimum mengikuti kolom mc_mst_users. */
export class ArhProfileDto implements ArhProfileInput {
  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty({ message: 'Nama wajib diisi.' }) @MaxLength(120)
  name!: string;

  @ApiProperty() @Transform(trim) @IsString() @MaxLength(100)
  @ValidateIf((o: ArhProfileDto) => o.email !== '' && o.email !== '-') @IsEmail({}, { message: 'Format email tidak valid.' })
  email!: string;

  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty({ message: 'Cabang wajib dipilih.' }) @MaxLength(10)
  branchId!: string;

  @ApiProperty() @Transform(trim) @IsString() @MaxLength(100)
  mobilePhone!: string;

  @ApiPropertyOptional({ description: 'Diabaikan: jabatan selalu = deskripsi role' }) @IsOptional() @IsString() @MaxLength(80)
  jabatan?: string;

  @ApiProperty() @IsBoolean()
  active!: boolean;
}

/** Field bersama form user aplikasi lama (panjang mengikuti kolom mc_mst_users). */
class LegacyUserFields {
  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty({ message: 'Role wajib dipilih.' }) @MaxLength(15)
  role!: string;

  @ApiProperty() @Transform(trim) @IsString() @MaxLength(100)
  @ValidateIf((o: LegacyUserFields) => o.email !== '' && o.email !== '-') @IsEmail({}, { message: 'Format email tidak valid.' })
  email!: string;

  @ApiProperty() @Transform(trim) @IsString() @MaxLength(100)
  mobilePhone!: string;

  @ApiPropertyOptional({ description: 'Diabaikan: jabatan selalu = deskripsi role' }) @IsOptional() @IsString() @MaxLength(80)
  jabatan?: string;

  @ApiProperty({ description: 'NIK atasan (SPV/ARH); kosong = tanpa atasan' }) @Transform(trim) @IsString() @MaxLength(20)
  spvNik!: string;
}

export class LegacyUserCreateDto extends LegacyUserFields implements LegacyUserCreate {
  @ApiProperty({ description: 'NIK di master karyawan (vmf_mst_employee)' }) @Transform(trim) @IsString()
  @IsNotEmpty({ message: 'Karyawan wajib dipilih.' }) @MaxLength(15)
  nik!: string;
}

export class LegacyUserUpdateDto extends LegacyUserFields implements LegacyUserInput {
  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty({ message: 'Nama wajib diisi.' }) @MaxLength(120)
  name!: string;

  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty({ message: 'Cabang wajib dipilih.' }) @MaxLength(10)
  branchId!: string;

  @ApiProperty() @IsBoolean()
  active!: boolean;
}

export class EmployeeSearchDto {
  @IsOptional() @IsString() @MaxLength(50)
  search?: string;
}

/** Admin menyetujui pengajuan batal kwitansi; catatan (cancelled_comments) wajib. */
export class CancelApproveDto extends ReceiptKeyDto {
  @ApiProperty({ description: 'Catatan batal (cancelled_comments)' }) @Transform(trim) @IsString() @IsNotEmpty({ message: 'Catatan wajib diisi.' }) @MaxLength(255)
  comment!: string;
}
