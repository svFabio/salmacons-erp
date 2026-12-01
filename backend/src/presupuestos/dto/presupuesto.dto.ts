import {
  IsArray,
  IsBoolean,
  IsInt,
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
import { MAX_MERMA_APU } from '../../domain/apu.engine';
import { BARRA_COMERCIAL_M } from '../../domain/acero.engine';

export class CrearRubroDto {
  @IsUUID('4')
  versionId!: string;

  @IsString()
  @MaxLength(20)
  codigo!: string;

  @IsString()
  @MaxLength(120)
  nombre!: string;

  @IsInt()
  @Min(1)
  orden!: number;
}

export class CrearItemObraDto {
  @IsUUID('4')
  rubroId!: string;

  @IsString()
  @MaxLength(20)
  codigo!: string;

  @IsString()
  @MaxLength(200)
  descripcion!: string;

  @IsString()
  @MaxLength(15)
  unidad!: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  rendimientoDiario?: number;
}

export class FilaComputoDto {
  @IsString()
  elemento!: string;

  @IsNumber()
  @IsPositive()
  veces!: number;

  @IsNumber()
  @IsPositive()
  largo!: number;

  @IsNumber()
  @IsPositive()
  altoOAncho!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  profundidad?: number;

  @IsNumber()
  @Min(0)
  vanos!: number;
}

export class GuardarComputosDto {
  @IsBoolean()
  esCimientoCorrido!: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FilaComputoDto)
  filas!: FilaComputoDto[];
}

export class LineaApuDto {
  @IsUUID('4')
  insumoId!: string;

  @IsNumber()
  @IsPositive()
  rendimiento!: number;

  @IsNumber()
  @Min(0)
  @Max(MAX_MERMA_APU)
  factorMerma!: number;
}

export class GuardarApuDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LineaApuDto)
  lineas!: LineaApuDto[];
}

export class CorteAceroDto {
  @IsNumber()
  @IsPositive()
  diametroMm!: number;

  @IsNumber()
  @IsPositive()
  @Max(BARRA_COMERCIAL_M)
  longitudPiezaM!: number;

  @IsInt()
  @Min(1)
  cantidadPiezas!: number;
}

export class OptimizarAceroDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CorteAceroDto)
  cortes!: CorteAceroDto[];
}

export class CrearOrdenCambioDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsOptional()
  @IsUUID('4')
  itemId?: string;

  @IsString()
  @MaxLength(20)
  codigo!: string;

  @IsString()
  descripcion!: string;

  @IsNumber()
  @IsPositive()
  montoAdicional!: number;

  @IsOptional()
  @IsBoolean()
  aprobada?: boolean;
}
