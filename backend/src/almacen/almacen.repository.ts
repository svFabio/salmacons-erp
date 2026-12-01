import { Injectable } from '@nestjs/common';
import {
  EstadoObra,
  KardexSaldo,
  MovimientoAlmacen,
  Prisma,
  TipoMovimiento,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AccesoObraDenegadoError, AppError } from '../common/errors/app.error';

const MAX_HISTORIAL_MOVIMIENTOS = 25;
const PRISMA_UNIQUE_VIOLATION = 'P2002';

export interface RegistrarMovimientoInput {
  id: string;
  proyectoId: string;
  insumoId: string;
  itemId?: string;
  proyectoOrigenId?: string;
  tipo: TipoMovimiento;
  cantidad: number;
  costoUnitario?: number;
  nroRemision?: string;
  motivo?: string;
}

export interface MovimientoKardexCalculo {
  nuevoSaldoDec: Prisma.Decimal;
  nuevoCppDec: Prisma.Decimal;
  costoAplicadoDec: Prisma.Decimal;
}

export type KardexConInsumo = KardexSaldo & {
  insumo: {
    id: string;
    codigo: string;
    descripcion: string;
    unidad: string;
    stockMinimo: Prisma.Decimal;
  };
  movimientos: MovimientoAlmacen[];
};

@Injectable()
export class AlmacenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findKardexByProyecto(proyectoId: string): Promise<KardexConInsumo[]> {
    return this.prisma.kardexSaldo.findMany({
      where: { proyectoId },
      include: {
        insumo: {
          select: {
            id: true,
            codigo: true,
            descripcion: true,
            unidad: true,
            stockMinimo: true,
          },
        },
        movimientos: {
          orderBy: { registradoEn: 'desc' },
          take: MAX_HISTORIAL_MOVIMIENTOS,
        },
      },
      orderBy: { insumo: { codigo: 'asc' } },
    });
  }

  async findMovimientoById(
    id: string,
  ): Promise<(MovimientoAlmacen & { kardex: { proyectoId: string } }) | null> {
    return this.prisma.movimientoAlmacen.findUnique({
      where: { id },
      include: { kardex: { select: { proyectoId: true } } },
    });
  }

  async findEstadoProyecto(proyectoId: string): Promise<EstadoObra | null> {
    const p = await this.prisma.proyecto.findUnique({
      where: { id: proyectoId },
      select: { estado: true },
    });
    return p?.estado ?? null;
  }

  async registrarMovimientoAtomico(
    input: RegistrarMovimientoInput,
    calcular: (ctx: {
      saldoActual: Prisma.Decimal;
      cppActual: Prisma.Decimal;
      costoOrigen?: Prisma.Decimal;
    }) => MovimientoKardexCalculo,
  ): Promise<{ idempotente: boolean; movimiento: MovimientoAlmacen }> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existente = await tx.movimientoAlmacen.findUnique({
          where: { id: input.id },
          include: { kardex: { select: { proyectoId: true } } },
        });
        if (existente) {
          if (existente.kardex.proyectoId !== input.proyectoId) {
            throw new AccesoObraDenegadoError(existente.kardex.proyectoId);
          }
          return { idempotente: true, movimiento: existente };
        }

        let costoOrigen: Prisma.Decimal | undefined;
        if (input.tipo === TipoMovimiento.REMANENTE && input.proyectoOrigenId) {
          const kardexOrigen = await tx.kardexSaldo.findUnique({
            where: {
              proyectoId_insumoId: {
                proyectoId: input.proyectoOrigenId,
                insumoId: input.insumoId,
              },
            },
          });
          const saldoOrigen = new Prisma.Decimal(
            kardexOrigen?.saldoCantidad ?? 0,
          );
          const cantidadTransferir = new Prisma.Decimal(input.cantidad);
          if (!kardexOrigen || saldoOrigen.lt(cantidadTransferir)) {
            throw new AppError(
              'Saldo insuficiente en obra origen para reasignar remanente',
              400,
              'KARDEX_STOCK_INSUFICIENTE',
            );
          }
          await tx.kardexSaldo.update({
            where: { id: kardexOrigen.id },
            data: { saldoCantidad: saldoOrigen.minus(cantidadTransferir) },
          });
          costoOrigen = new Prisma.Decimal(kardexOrigen.cppActual);
        }

        let kardex = await tx.kardexSaldo.findUnique({
          where: {
            proyectoId_insumoId: {
              proyectoId: input.proyectoId,
              insumoId: input.insumoId,
            },
          },
        });

        if (!kardex) {
          kardex = await tx.kardexSaldo.create({
            data: {
              proyectoId: input.proyectoId,
              insumoId: input.insumoId,
              saldoCantidad: new Prisma.Decimal(0),
              cppActual: new Prisma.Decimal(0),
            },
          });
        }

        const calculo = calcular({
          saldoActual: new Prisma.Decimal(kardex.saldoCantidad),
          cppActual: new Prisma.Decimal(kardex.cppActual),
          costoOrigen,
        });

        const movimiento = await tx.movimientoAlmacen.create({
          data: {
            id: input.id,
            kardexId: kardex.id,
            itemId: input.itemId,
            proyectoOrigenId: input.proyectoOrigenId,
            tipo: input.tipo,
            cantidad: new Prisma.Decimal(input.cantidad),
            costoUnitario: calculo.costoAplicadoDec,
            nroRemision: input.nroRemision,
            motivo: input.motivo,
          },
        });

        await tx.kardexSaldo.update({
          where: { id: kardex.id },
          data: {
            saldoCantidad: calculo.nuevoSaldoDec,
            cppActual: calculo.nuevoCppDec,
          },
        });

        return { idempotente: false, movimiento };
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === PRISMA_UNIQUE_VIOLATION
      ) {
        const replay = await this.findMovimientoById(input.id);
        if (replay) {
          if (replay.kardex.proyectoId !== input.proyectoId) {
            throw new AccesoObraDenegadoError(replay.kardex.proyectoId);
          }
          return { idempotente: true, movimiento: replay };
        }
      }
      throw error;
    }
  }

  async findConsumoRealPorInsumo(
    proyectoId: string,
  ): Promise<Map<string, Prisma.Decimal>> {
    const saldos = await this.prisma.kardexSaldo.findMany({
      where: { proyectoId },
      include: {
        movimientos: {
          where: {
            tipo: { in: [TipoMovimiento.EGRESO, TipoMovimiento.MERMA] },
          },
          select: { cantidad: true },
        },
      },
    });

    const mapa = new Map<string, Prisma.Decimal>();
    for (const s of saldos) {
      const total = s.movimientos.reduce(
        (acc, m) => acc.plus(new Prisma.Decimal(m.cantidad)),
        new Prisma.Decimal(0),
      );
      mapa.set(s.insumoId, total);
    }
    return mapa;
  }
}
