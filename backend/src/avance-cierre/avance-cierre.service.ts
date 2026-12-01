import { Injectable } from '@nestjs/common';
import {
  ActaRecepcion,
  AvanceItem,
  CertificadoAvance,
  EstadoObra,
  LiquidacionFinal,
  TipoRecepcion,
} from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { AppError } from '../common/errors/app.error';
import { assertAccesoProyecto } from '../common/guards/proyecto-access.helper';
import { AvanceCierreRepository } from './avance-cierre.repository';
import {
  EmitirCertificadoDto,
  ObservacionActaDto,
  RegistrarActaDto,
  RegistrarAvanceItemDto,
} from './dto/avance-cierre.dto';

function parseObservaciones(raw: unknown): ObservacionActaDto[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (item): item is ObservacionActaDto =>
      typeof item === 'object' &&
      item !== null &&
      'subsanada' in item &&
      typeof (item as { subsanada: unknown }).subsanada === 'boolean',
  );
}

@Injectable()
export class AvanceCierreService {
  constructor(private readonly repo: AvanceCierreRepository) {}

  async registrarAvance(
    dto: RegistrarAvanceItemDto,
    user: AuthUser,
  ): Promise<{ idempotente: boolean; avance: AvanceItem }> {
    const existente = await this.repo.findAvanceById(dto.id);
    if (existente) {
      return { idempotente: true, avance: existente };
    }

    const item = await this.repo.findItemConAvances(dto.itemId);
    if (!item) {
      throw new AppError(
        'Partida constructiva no encontrada',
        404,
        'ITEM_NO_ENCONTRADO',
      );
    }
    assertAccesoProyecto(user, item.rubro.version.proyectoId);

    const ejecutadoPrevio = item.avances.reduce(
      (acc, av) => acc + Number(av.cantidadEjecutada),
      0,
    );
    const volumenTope = Number(item.volumenNeto);
    if (ejecutadoPrevio + dto.cantidadEjecutada > volumenTope + 1e-6) {
      throw new AppError(
        'No se permite sobre-ejecución física sobre el volumen contratado del ítem',
        400,
        'SOBRE_EJECUCION_PROHIBIDA',
      );
    }

    const montoEjecutado =
      Math.round(dto.cantidadEjecutada * Number(item.precioUnitario) * 100) /
      100;
    const avance = await this.repo.createAvanceConFotos(dto, montoEjecutado);
    return { idempotente: false, avance };
  }

  async emitirCertificado(
    dto: EmitirCertificadoDto,
  ): Promise<CertificadoAvance> {
    const pendientes = await this.repo.findAvancesSinCertificar(dto.proyectoId);
    if (pendientes.length === 0) {
      throw new AppError(
        'No existen nuevos avances físicos pendientes para certificar en este período',
        400,
        'SIN_AVANCES_PARA_CERTIFICAR',
      );
    }

    const montoPeriodo =
      Math.round(
        pendientes.reduce((acc, a) => acc + Number(a.montoEjecutado), 0) * 100,
      ) / 100;
    const [presupuestoTotal, ejecutadoTotal] = await Promise.all([
      this.repo.findPresupuestoTotalAprobado(dto.proyectoId),
      this.repo.findTotalEjecutadoProyecto(dto.proyectoId),
    ]);
    const porcentajeAcumulado =
      presupuestoTotal > 0
        ? Math.min(
            100,
            Math.round((ejecutadoTotal / presupuestoTotal) * 10000) / 100,
          )
        : 0;

    return this.repo.emitirCertificado(
      dto.proyectoId,
      new Date(dto.fechaCorte),
      montoPeriodo,
      porcentajeAcumulado,
      pendientes.map((p) => p.id),
    );
  }

  async registrarActa(dto: RegistrarActaDto): Promise<ActaRecepcion> {
    if (dto.tipo === TipoRecepcion.PROVISIONAL) {
      return this.repo.upsertActaYActualizarObra(dto, EstadoObra.EN_GARANTIA);
    }

    const provisional = await this.repo.findActaPorTipo(
      dto.proyectoId,
      TipoRecepcion.PROVISIONAL,
    );
    if (!provisional) {
      throw new AppError(
        'Debe existir un Acta de Recepción Provisional previa antes de emitir la Definitiva',
        400,
        'RECEPCION_PROVISIONAL_REQUERIDA',
      );
    }

    const obsProvisional = parseObservaciones(provisional.observaciones);
    const pendientes = obsProvisional.filter((o) => !o.subsanada);
    if (pendientes.length > 0) {
      throw new AppError(
        `Existen ${pendientes.length} observaciones abiertas en la recepción provisional`,
        400,
        'OBSERVACIONES_PENDIENTES',
      );
    }

    return this.repo.upsertActaYActualizarObra(dto, EstadoObra.ENTREGADA);
  }

  async generarLiquidacionFinal(proyectoId: string): Promise<LiquidacionFinal> {
    const definitiva = await this.repo.findActaPorTipo(
      proyectoId,
      TipoRecepcion.DEFINITIVA,
    );
    if (!definitiva) {
      throw new AppError(
        'La Liquidación Final requiere Acta de Recepción Definitiva registrada',
        400,
        'RECEPCION_DEFINITIVA_REQUERIDA',
      );
    }

    const [montoContratado, montoAdicionales, montoEjecutado] =
      await Promise.all([
        this.repo.findPresupuestoTotalAprobado(proyectoId),
        this.repo.findAdicionalesAprobados(proyectoId),
        this.repo.findTotalEjecutadoProyecto(proyectoId),
      ]);

    const saldoFinal =
      Math.round((montoContratado + montoAdicionales - montoEjecutado) * 100) /
      100;

    return this.repo.upsertLiquidacionFinal({
      proyectoId,
      montoContratado,
      montoAdicionales,
      montoEjecutado,
      saldoFinal,
    });
  }
}
