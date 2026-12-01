import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { EstadoObra } from '@prisma/client';

export const MAX_PLAZO_DIAS = 1825;

export class CrearProyectoDto {
  @IsUUID('4')
  clienteId!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(120)
  nombre!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(150)
  ubicacion!: string;

  @IsDateString()
  fechaInicio!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_PLAZO_DIAS)
  plazoDias!: number;
}

export class ActualizarEstadoProyectoDto {
  @IsEnum(EstadoObra)
  estado!: EstadoObra;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nombre?: string;
}
