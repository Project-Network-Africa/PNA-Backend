import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class AdminMagicLinkExchangeDto {
  @ApiProperty({ example: 'projectnetworkafrica@gmail.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: '8f4c2e1b9a0d...' })
  @IsString()
  @IsNotEmpty()
  token_hash: string;

  @ApiPropertyOptional({ example: 'magiclink', default: 'magiclink' })
  @IsOptional()
  @IsString()
  type?: string;
}