import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import type { ArhProfileInput } from '@mizuho/shared';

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
  @ValidateIf((o: ArhProfileDto) => o.email !== '') @IsEmail({}, { message: 'Format email tidak valid.' })
  email!: string;

  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty({ message: 'Cabang wajib dipilih.' }) @MaxLength(10)
  branchId!: string;

  @ApiProperty() @Transform(trim) @IsString() @MaxLength(100)
  mobilePhone!: string;

  @ApiProperty() @Transform(trim) @IsString() @MaxLength(80)
  jabatan!: string;

  @ApiProperty() @IsBoolean()
  active!: boolean;
}
