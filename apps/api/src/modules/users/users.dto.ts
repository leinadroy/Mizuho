import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class CreateUserDto {
  @ApiProperty() @IsString() @IsNotEmpty({ message: 'Nama lengkap wajib diisi.' }) @MaxLength(100)
  fullName: string;

  @ApiProperty() @IsString() @Matches(/^[a-zA-Z0-9._-]{3,50}$/, { message: 'Username 3–50 karakter: huruf, angka, titik, _ atau -.' })
  username: string;

  @ApiPropertyOptional() @IsOptional() @ValidateIf((o) => o.email !== '' && o.email !== null)
  @IsEmail({}, { message: 'Format email tidak valid.' }) @MaxLength(100)
  email?: string | null;

  @ApiProperty() @Type(() => Number) @IsInt({ message: 'Role wajib dipilih.' })
  roleId: number;

  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ minLength: 8 }) @IsString() @MinLength(8, { message: 'Password minimal 8 karakter.' }) @MaxLength(200)
  password: string;
}

/** Saat update semua opsional; password kosong = tidak diganti. */
export class UpdateUserDto extends PartialType(CreateUserDto) {
  @ApiPropertyOptional() @IsOptional() @ValidateIf((o) => o.password !== '')
  @IsString() @MinLength(8, { message: 'Password minimal 8 karakter.' }) @MaxLength(200)
  declare password?: string;
}
