import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TipoRecepcion } from '@prisma/client';

export class FotoAvanceDto {
  @IsUUID('4')
  id!: string;

  @IsUrl()
  cloudinaryUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string;

  @IsBoolean()
  visibleCliente!: boolean;
}

export class RegistrarAvanceItemDto {
  @IsUUID('4')
  id!: string;

  @IsUUID('4')
  itemId!: string;

  @IsDateString()
  fecha!: string;

  @IsNumber()
  @IsPositive()
  cantidadEjecutada!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FotoAvanceDto)
  fotos?: FotoAvanceDto[];
}

export class EmitirCertificadoDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsDateString()
  fechaCorte!: string;
}

export class ObservacionActaDto {
  @IsString()
  descripcion!: string;

  @IsString()
  responsable!: string;

  @IsBoolean()
  subsanada!: boolean;
}

export class RegistrarActaDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsEnum(TipoRecepcion)
  tipo!: TipoRecepcion;

  @IsDateString()
  fechaActa!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  diasGarantia?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ObservacionActaDto)
  observaciones!: ObservacionActaDto[];
}
