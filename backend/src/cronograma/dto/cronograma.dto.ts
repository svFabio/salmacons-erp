import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoPrecedencia } from '@prisma/client';

export const MAX_OBREROS_CUADRILLA = 50;
export const MAX_LAG_DIAS = 60;
export const MAX_NOMBRE_ACTIVIDAD_LEN = 150;

export class CrearActividadCpmDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsOptional()
  @IsUUID('4')
  itemId?: string;

  @IsString()
  @MaxLength(MAX_NOMBRE_ACTIVIDAD_LEN)
  nombre!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_OBREROS_CUADRILLA)
  obrerosAsignados!: number;

  @IsInt()
  @Min(0)
  duracionDias!: number;
}

export class AjustarCuadrillaDto {
  @IsInt()
  @Min(1)
  @Max(MAX_OBREROS_CUADRILLA)
  obrerosAsignados!: number;
}

export class CrearPrecedenciaDto {
  @IsUUID('4')
  predecesoraId!: string;

  @IsUUID('4')
  sucesoraId!: string;

  @IsEnum(TipoPrecedencia)
  tipo!: TipoPrecedencia;

  @IsInt()
  @Min(0)
  @Max(MAX_LAG_DIAS)
  lagDias!: number;
}
