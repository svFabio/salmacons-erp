import { Injectable } from '@nestjs/common';
import {
  EstadoPresupuesto,
  ItemObra,
  OrdenCambio,
  PlanillaCorteAcero,
  PresupuestoRubro,
  PresupuestoVersion,
  Prisma,
  TipoInsumo,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CrearItemObraDto,
  CrearOrdenCambioDto,
  CrearRubroDto,
} from './dto/presupuesto.dto';

export type VersionCompleta = PresupuestoVersion & {
  rubros: (PresupuestoRubro & { items: ItemObra[] })[];
};

export type ItemConApu = ItemObra & {
  rubro: PresupuestoRubro & { version: PresupuestoVersion };
  composicionesApu: {
    id: string;
    insumoId: string;
    rendimiento: Prisma.Decimal;
    factorMerma: Prisma.Decimal;
    subtotal: Prisma.Decimal;
    insumo: {
      id: string;
      codigo: string;
      descripcion: string;
      tipo: TipoInsumo;
      unidad: string;
      precioBase: Prisma.Decimal;
    };
  }[];
};

const INCLUDE_VERSION_COMPLETA = {
  rubros: {
    orderBy: { orden: 'asc' as const },
    include: {
      items: {
        orderBy: { codigo: 'asc' as const },
        include: {
          composicionesApu: {
            include: {
              insumo: {
                select: {
                  id: true,
                  codigo: true,
                  descripcion: true,
                  tipo: true,
                  unidad: true,
                  precioBase: true,
                },
              },
            },
          },
        },
      },
    },
  },
};

const INCLUDE_ITEM_CON_APU = {
  rubro: { include: { version: true } },
  composicionesApu: {
    include: {
      insumo: {
        select: {
          id: true,
          codigo: true,
          descripcion: true,
          tipo: true,
          unidad: true,
          precioBase: true,
        },
      },
    },
  },
};

@Injectable()
export class PresupuestosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findVersionesByProyecto(
    proyectoId: string,
  ): Promise<VersionCompleta[]> {
    return this.prisma.presupuestoVersion.findMany({
      where: { proyectoId },
      include: INCLUDE_VERSION_COMPLETA,
      orderBy: { numeroVersion: 'asc' },
    });
  }

  async findVersionById(versionId: string): Promise<VersionCompleta | null> {
    return this.prisma.presupuestoVersion.findUnique({
      where: { id: versionId },
      include: INCLUDE_VERSION_COMPLETA,
    });
  }

  async findRubroConVersion(
    rubroId: string,
  ): Promise<(PresupuestoRubro & { version: PresupuestoVersion }) | null> {
    return this.prisma.presupuestoRubro.findUnique({
      where: { id: rubroId },
      include: { version: true },
    });
  }

  async findItemConApu(itemId: string): Promise<ItemConApu | null> {
    return this.prisma.itemObra.findUnique({
      where: { id: itemId },
      include: INCLUDE_ITEM_CON_APU,
    });
  }

  async findInsumosByIds(
    ids: string[],
  ): Promise<Map<string, { tipo: TipoInsumo; precioBase: number }>> {
    const rows = await this.prisma.insumo.findMany({
      where: { id: { in: ids } },
      select: { id: true, tipo: true, precioBase: true },
    });
    const map = new Map<string, { tipo: TipoInsumo; precioBase: number }>();
    for (const r of rows) {
      map.set(r.id, { tipo: r.tipo, precioBase: Number(r.precioBase) });
    }
    return map;
  }

  async createRubro(dto: CrearRubroDto): Promise<PresupuestoRubro> {
    return this.prisma.presupuestoRubro.create({ data: dto });
  }

  async createItem(dto: CrearItemObraDto): Promise<ItemObra> {
    return this.prisma.itemObra.create({
      data: {
        rubroId: dto.rubroId,
        codigo: dto.codigo,
        descripcion: dto.descripcion,
        unidad: dto.unidad,
        rendimientoDiario: dto.rendimientoDiario ?? 1,
      },
    });
  }

  async updateComputos(
    itemId: string,
    volumenNeto: number,
    metadata: Prisma.InputJsonValue,
  ): Promise<ItemObra> {
    return this.prisma.itemObra.update({
      where: { id: itemId },
      data: { volumenNeto, metadata },
    });
  }

  async replaceApu(
    itemId: string,
    precioUnitario: number,
    lineas: {
      insumoId: string;
      rendimiento: number;
      factorMerma: number;
      subtotal: number;
    }[],
  ): Promise<ItemObra> {
    return this.prisma.$transaction(async (tx) => {
      await tx.composicionApu.deleteMany({ where: { itemId } });
      if (lineas.length > 0) {
        await tx.composicionApu.createMany({
          data: lineas.map((l) => ({ itemId, ...l })),
        });
      }
      return tx.itemObra.update({
        where: { id: itemId },
        data: { precioUnitario },
      });
    });
  }

  async updateMontoTotalVersion(
    versionId: string,
    montoTotal: Prisma.Decimal,
  ): Promise<PresupuestoVersion> {
    return this.prisma.presupuestoVersion.update({
      where: { id: versionId },
      data: { montoTotal },
    });
  }

  async findMaxNumeroVersion(proyectoId: string): Promise<number> {
    const maxRes = await this.prisma.presupuestoVersion.aggregate({
      where: { proyectoId },
      _max: { numeroVersion: true },
    });
    return maxRes._max.numeroVersion ?? 0;
  }

  async transicionarVersionAprobada(
    versionId: string,
    proyectoId: string,
    estadoAnterior: EstadoPresupuesto,
    estadoNuevo: EstadoPresupuesto,
    estadoReemplazado: EstadoPresupuesto,
  ): Promise<PresupuestoVersion> {
    return this.prisma.$transaction(async (tx) => {
      await tx.presupuestoVersion.updateMany({
        where: { proyectoId, estado: estadoAnterior },
        data: { estado: estadoReemplazado },
      });
      return tx.presupuestoVersion.update({
        where: { id: versionId },
        data: { estado: estadoNuevo },
      });
    });
  }

  async clonarVersion(
    origen: VersionCompleta,
    numeroVersion: number,
    estadoInicial: EstadoPresupuesto,
  ): Promise<PresupuestoVersion> {
    return this.prisma.$transaction(async (tx) => {
      const nueva = await tx.presupuestoVersion.create({
        data: {
          proyectoId: origen.proyectoId,
          numeroVersion,
          estado: estadoInicial,
          montoTotal: origen.montoTotal,
        },
      });
      for (const rubro of origen.rubros) {
        const nuevoRubro = await tx.presupuestoRubro.create({
          data: {
            versionId: nueva.id,
            codigo: rubro.codigo,
            nombre: rubro.nombre,
            orden: rubro.orden,
          },
        });
        for (const item of rubro.items) {
          await tx.itemObra.create({
            data: {
              rubroId: nuevoRubro.id,
              codigo: item.codigo,
              descripcion: item.descripcion,
              unidad: item.unidad,
              volumenNeto: item.volumenNeto,
              precioUnitario: item.precioUnitario,
              rendimientoDiario: item.rendimientoDiario,
              metadata: item.metadata ?? {},
            },
          });
        }
      }
      return nueva;
    });
  }

  async saveCortesAcero(
    itemId: string,
    filas: {
      diametroMm: number;
      longitudPiezaM: number;
      cantidadPiezas: number;
      barras12mRequeridas: number;
      mermaPct: number;
    }[],
  ): Promise<PlanillaCorteAcero[]> {
    return this.prisma.$transaction(async (tx) => {
      await tx.planillaCorteAcero.deleteMany({ where: { itemId } });
      await tx.planillaCorteAcero.createMany({
        data: filas.map((f) => ({ itemId, ...f })),
      });
      return tx.planillaCorteAcero.findMany({ where: { itemId } });
    });
  }

  async createOrdenCambio(dto: CrearOrdenCambioDto): Promise<OrdenCambio> {
    return this.prisma.ordenCambio.create({
      data: {
        proyectoId: dto.proyectoId,
        itemId: dto.itemId,
        codigo: dto.codigo,
        descripcion: dto.descripcion,
        montoAdicional: dto.montoAdicional,
        aprobada: dto.aprobada ?? false,
      },
    });
  }

  async findOrdenesCambio(proyectoId: string): Promise<OrdenCambio[]> {
    return this.prisma.ordenCambio.findMany({
      where: { proyectoId },
      orderBy: { registradoEn: 'desc' },
    });
  }

  async findItemsConApuPorVersion(versionId: string): Promise<ItemConApu[]> {
    return this.prisma.itemObra.findMany({
      where: { rubro: { versionId } },
      include: INCLUDE_ITEM_CON_APU,
    });
  }
}
