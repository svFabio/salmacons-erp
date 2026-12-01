import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum TipoOperacionOutbox {
  MOVIMIENTO_ALMACEN = 'MOVIMIENTO_ALMACEN',
  ASISTENCIA_JORNAL = 'ASISTENCIA_JORNAL',
  AVANCE_ITEM = 'AVANCE_ITEM',
  AVANCE_DESTAJO = 'AVANCE_DESTAJO',
}

export class OperacionOutboxDto {
  @IsUUID('4')
  clientUuid!: string;

  @IsEnum(TipoOperacionOutbox)
  tipo!: TipoOperacionOutbox;

  // Validated explicitly per operation type inside GerenciaPortalService
  payload!: unknown;
}

export class SincronizarOutboxDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OperacionOutboxDto)
  operaciones!: OperacionOutboxDto[];
}

export class GenerarEnlaceClienteDto {
  @IsUUID('4')
  proyectoId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  diasVigencia?: number;
}
