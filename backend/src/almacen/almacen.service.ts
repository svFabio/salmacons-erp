import { Injectable } from '@nestjs/common';
import {
  EstadoObra,
  EstadoPresupuesto,
  MovimientoAlmacen,
  Prisma,
  TipoMovimiento,
} from '@prisma/client';
import type { AuthUser } from '../auth/auth.types';
import { AppError } from '../common/errors/app.error';
import { assertAccesoProyecto } from '../common/guards/proyecto-access.helper';
import {
  calcularDesvioConsumo,
  calcularMovimientoKardex,
  DesvioConsumoResult,
  evaluarAlertaRop,
} from '../domain/kardex.engine';
import { PresupuestosService } from '../presupuestos/presupuestos.service';
import { AlmacenRepository, KardexConInsumo } from './almacen.repository';
import { RegistrarMovimientoAlmacenDto } from './dto/almacen.dto';

const ESCALA_DECIMAL_VALOR = 2;
const MIN_LONGITUD_MOTIVO_MERMA = 10;

export interface KardexItemView {
  kardexId: string;
  insumoId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  saldoCantidad: number;
  cppActual: number;
  valorTotal: number;
  stockMinimo: number;
  alertaRop: boolean;
  movimientos: MovimientoAlmacen[];
}

export interface ComparativoMaterialDto extends DesvioConsumoResult {
  insumoId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  teoricoApu: number;
  realVales: number;
}

@Injectable()
export class AlmacenService {
  constructor(
    private readonly repo: AlmacenRepository,
    private readonly presupuestosService: PresupuestosService,
  ) {}

  async obtenerKardex(
    proyectoId: string,
    user: AuthUser,
  ): Promise<KardexItemView[]> {
    assertAccesoProyecto(user, proyectoId);
    const saldos: KardexConInsumo[] =
      await this.repo.findKardexByProyecto(proyectoId);
    return saldos.map((s) => {
      const saldoDecimal = new Prisma.Decimal(s.saldoCantidad);
      const cppDecimal = new Prisma.Decimal(s.cppActual);
      const stockMinDecimal = new Prisma.Decimal(s.insumo.stockMinimo);
      const valorTotal = saldoDecimal
        .mul(cppDecimal)
        .toDecimalPlaces(ESCALA_DECIMAL_VALOR)
        .toNumber();
      const saldoCantidad = saldoDecimal.toNumber();
      const cppActual = cppDecimal.toNumber();
      const stockMinimo = stockMinDecimal.toNumber();
      return {
        kardexId: s.id,
        insumoId: s.insumoId,
        codigo: s.insumo.codigo,
        descripcion: s.insumo.descripcion,
        unidad: s.insumo.unidad,
        saldoCantidad,
        cppActual,
        valorTotal,
        stockMinimo,
        alertaRop: evaluarAlertaRop(saldoCantidad, stockMinimo),
        movimientos: s.movimientos,
      };
    });
  }

  async registrarMovimiento(
    dto: RegistrarMovimientoAlmacenDto,
    user: AuthUser,
  ): Promise<{ idempotente: boolean; movimiento: MovimientoAlmacen }> {
    assertAccesoProyecto(user, dto.proyectoId);

    if (dto.tipo === TipoMovimiento.EGRESO && !dto.itemId) {
      throw new AppError(
        'Debe seleccionar la partida constructiva destino para el vale de salida',
        400,
        'VALE_SIN_PARTIDA',
      );
    }

    if (dto.tipo === TipoMovimiento.REMANENTE) {
      if (!dto.proyectoOrigenId) {
        throw new AppError(
          'Debe especificar la obra cerrada de origen para reasignar remanentes',
          400,
          'REMANENTE_SIN_ORIGEN',
        );
      }
      const estadoOrigen = await this.repo.findEstadoProyecto(
        dto.proyectoOrigenId,
      );
      if (estadoOrigen !== EstadoObra.ENTREGADA) {
        throw new AppError(
          'No se permiten transferencias entre obras activas; el origen debe estar ENTREGADA',
          400,
          'TRANSFERENCIA_OBRA_ACTIVA_PROHIBIDA',
        );
      }
    }

    if (
      dto.tipo === TipoMovimiento.MERMA &&
      (!dto.motivo || dto.motivo.trim().length < MIN_LONGITUD_MOTIVO_MERMA)
    ) {
      throw new AppError(
        `Las mermas justificadas requieren un motivo de al menos ${MIN_LONGITUD_MOTIVO_MERMA} caracteres`,
        400,
        'MERMA_MOTIVO_REQUERIDO',
      );
    }

    return this.repo.registrarMovimientoAtomico(dto, (ctx) => {
      const costoEfectivo =
        dto.costoUnitario !== undefined && dto.costoUnitario > 0
          ? dto.costoUnitario
          : (ctx.costoOrigen ?? 0);
      return calcularMovimientoKardex({
        saldoActual: ctx.saldoActual,
        cppActual: ctx.cppActual,
        tipo: dto.tipo,
        cantidad: dto.cantidad,
        costoUnitario: costoEfectivo,
      });
    });
  }

  async compararPlanificadoVsReal(
    proyectoId: string,
    user: AuthUser,
  ): Promise<ComparativoMaterialDto[]> {
    assertAccesoProyecto(user, proyectoId);
    const versiones =
      await this.presupuestosService.listarVersiones(proyectoId);
    const vigente = versiones.find(
      (v) => v.estado === EstadoPresupuesto.APROBADA,
    );
    if (!vigente) {
      return [];
    }

    const [explosion, realPorInsumo] = await Promise.all([
      this.presupuestosService.explosionInsumos(vigente.id),
      this.repo.findConsumoRealPorInsumo(proyectoId),
    ]);

    return explosion.map((exp) => {
      const realDec = realPorInsumo.get(exp.insumoId) ?? new Prisma.Decimal(0);
      const desvio = calcularDesvioConsumo(exp.cantidadTotal, realDec);
      return {
        insumoId: exp.insumoId,
        codigo: exp.codigo,
        descripcion: exp.descripcion,
        unidad: exp.unidad,
        teoricoApu: exp.cantidadTotal,
        realVales: realDec.toNumber(),
        ...desvio,
      };
    });
  }
}
