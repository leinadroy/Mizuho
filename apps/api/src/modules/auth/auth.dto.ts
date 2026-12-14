import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty() @IsString() @IsNotEmpty({ message: 'Username wajib diisi.' }) @MaxLength(50)
  username: string;

  @ApiProperty() @IsString() @IsNotEmpty({ message: 'Password wajib diisi.' }) @MaxLength(200)
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty() @IsString() @IsNotEmpty({ message: 'Password lama wajib diisi.' })
  current: string;

  @ApiProperty({ minLength: 8 })
  @IsString() @MinLength(8, { message: 'Password baru minimal 8 karakter.' }) @MaxLength(200)
  password: string;
}
