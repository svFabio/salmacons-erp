import {
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PeriodicidadPago } from '@prisma/client';

export class CrearTrabajadorDto {
  @IsString()
  @MaxLength(20)
  ci!: string;

  @IsString()
  @MaxLength(120)
  nombreCompleto!: string;

  @IsString()
  @MaxLength(60)
  categoria!: string;

  @IsNumber()
  @IsPositive()
  jornalDiario!: number;
}

export class ItemAsistenciaDto {
  @IsUUID('4')
  id!: string;

  @IsUUID('4')
  trabajadorId!: string;

  @IsDateString()
  fecha!: string;

  @IsNumber()
  @IsIn([0, 0.5, 1])
  fraccion!: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  observacion?: string;
}

export class RegistrarAsistenciasDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItemAsistenciaDto)
  registros!: ItemAsistenciaDto[];
}

export class CrearAnticipoDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsUUID('4')
  trabajadorId!: string;

  @IsDateString()
  fecha!: string;

  @IsNumber()
  @IsPositive()
  monto!: number;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  observacion?: string;
}

export class GenerarPlanillaDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsEnum(PeriodicidadPago)
  periodicidad!: PeriodicidadPago;

  @IsDateString()
  fechaInicio!: string;

  @IsDateString()
  fechaFin!: string;
}

export class CrearContratoDestajoDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsUUID('4')
  itemId!: string;

  @IsString()
  @MaxLength(120)
  contratista!: string;

  @IsNumber()
  @IsPositive()
  precioPactado!: number;

  @IsNumber()
  @IsPositive()
  cantidadContratada!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(15)
  pctGarantia?: number;

  @IsDateString()
  fechaInicio!: string;

  @IsDateString()
  fechaFin!: string;
}

export class CertificarDestajoDto {
  @IsUUID('4')
  id!: string;

  @IsUUID('4')
  contratoId!: string;

  @IsDateString()
  fecha!: string;

  @IsNumber()
  @IsPositive()
  cantidadMedida!: number;
}
