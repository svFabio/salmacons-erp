import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CrearClienteDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  razonSocial!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(25)
  nitCi!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string;
}
