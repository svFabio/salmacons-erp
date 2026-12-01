import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoMovimiento } from '@prisma/client';

export class RegistrarMovimientoAlmacenDto {
  @IsUUID('4')
  id!: string; // UUID generado por cliente para idempotencia offline

  @IsUUID('4')
  proyectoId!: string;

  @IsUUID('4')
  insumoId!: string;

  @IsOptional()
  @IsUUID('4')
  itemId?: string;

  @IsOptional()
  @IsUUID('4')
  proyectoOrigenId?: string;

  @IsEnum(TipoMovimiento)
  tipo!: TipoMovimiento;

  @IsNumber()
  @IsPositive()
  cantidad!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costoUnitario?: number;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  nroRemision?: string;

  @IsOptional()
  @IsString()
  motivo?: string;
}
