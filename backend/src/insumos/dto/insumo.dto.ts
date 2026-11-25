import {
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PartialType } from '@nestjs/mapped-types';
import { TipoInsumo } from '@prisma/client';

export class CrearInsumoDto {
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  codigo!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  descripcion!: string;

  @IsEnum(TipoInsumo)
  tipo!: TipoInsumo;

  @IsString()
  @MinLength(1)
  @MaxLength(15)
  unidad!: string;

  @IsNumber()
  @IsPositive()
  precioBase!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  stockMinimo?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  proveedor?: string;
}

export class ActualizarInsumoDto extends PartialType(CrearInsumoDto) {}

export class FilaImportacionInsumoDto {
  @IsString()
  @MaxLength(20)
  codigo!: string;

  @IsString()
  @MaxLength(150)
  descripcion!: string;

  @IsEnum(TipoInsumo)
  tipo!: TipoInsumo;

  @IsString()
  @MaxLength(15)
  unidad!: string;

  @IsNumber()
  precioBase!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  stockMinimo?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  proveedor?: string;
}

export class ImportarInsumosDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FilaImportacionInsumoDto)
  filas!: FilaImportacionInsumoDto[];
}
