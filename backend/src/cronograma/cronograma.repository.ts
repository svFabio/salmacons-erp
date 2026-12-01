import { Injectable } from '@nestjs/common';
import {
  ActividadCpm,
  PrecedenciaCpm,
  Prisma,
  TipoPrecedencia,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActividadCpmCalculada } from '../domain/cpm.engine';

export interface CrearActividadInput {
  proyectoId: string;
  itemId?: string;
  nombre: string;
  obrerosAsignados: number;
  duracionDias: number;
}

export interface CrearPrecedenciaInput {
  predecesoraId: string;
  sucesoraId: string;
  tipo: TipoPrecedencia;
  lagDias: number;
}

export type ActividadConItem = ActividadCpm & {
  item: {
    volumenNeto: Prisma.Decimal;
    rendimientoDiario: Prisma.Decimal;
  } | null;
};

export interface CronogramaTxStore {
  findActividadesMinByProyecto(
    proyectoId: string,
  ): Promise<{ id: string; duracionDias: number }[]>;
  findPrecedenciasByProyecto(proyectoId: string): Promise<PrecedenciaCpm[]>;
  insertPrecedencia(data: CrearPrecedenciaInput): Promise<PrecedenciaCpm>;
}

@Injectable()
export class CronogramaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findActividadesByProyecto(
    proyectoId: string,
  ): Promise<ActividadConItem[]> {
    return this.prisma.actividadCpm.findMany({
      where: { proyectoId },
      include: {
        item: { select: { volumenNeto: true, rendimientoDiario: true } },
      },
      orderBy: [{ es: 'asc' }, { nombre: 'asc' }],
    });
  }

  async findActividadById(id: string): Promise<ActividadConItem | null> {
    return this.prisma.actividadCpm.findUnique({
      where: { id },
      include: {
        item: { select: { volumenNeto: true, rendimientoDiario: true } },
      },
    });
  }

  async findPrecedenciasByProyecto(
    proyectoId: string,
  ): Promise<PrecedenciaCpm[]> {
    return this.prisma.precedenciaCpm.findMany({
      where: { predecesora: { proyectoId } },
    });
  }

  async findItemProyectoId(itemId: string): Promise<string | null> {
    const item = await this.prisma.itemObra.findUnique({
      where: { id: itemId },
      select: {
        rubro: { select: { version: { select: { proyectoId: true } } } },
      },
    });
    return item?.rubro.version.proyectoId ?? null;
  }

  async createActividad(data: CrearActividadInput): Promise<ActividadCpm> {
    return this.prisma.actividadCpm.create({ data });
  }

  async updateCuadrillaYDuracion(
    id: string,
    obrerosAsignados: number,
    duracionDias: number,
  ): Promise<ActividadCpm> {
    return this.prisma.actividadCpm.update({
      where: { id },
      data: { obrerosAsignados, duracionDias },
    });
  }

  async runSerializable<T>(
    work: (txStore: CronogramaTxStore) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        const txStore: CronogramaTxStore = {
          findActividadesMinByProyecto: (proyectoId) =>
            tx.actividadCpm.findMany({
              where: { proyectoId },
              select: { id: true, duracionDias: true },
            }),
          findPrecedenciasByProyecto: (proyectoId) =>
            tx.precedenciaCpm.findMany({
              where: { predecesora: { proyectoId } },
            }),
          insertPrecedencia: (data) => tx.precedenciaCpm.create({ data }),
        };
        return work(txStore);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async deletePrecedencia(
    predecesoraId: string,
    sucesoraId: string,
  ): Promise<boolean> {
    const res = await this.prisma.precedenciaCpm.deleteMany({
      where: { predecesoraId, sucesoraId },
    });
    return res.count > 0;
  }

  async saveTiemposCalculados(
    calculadas: ActividadCpmCalculada[],
  ): Promise<void> {
    await this.prisma.$transaction(
      calculadas.map((c) =>
        this.prisma.actividadCpm.update({
          where: { id: c.id },
          data: {
            es: c.es,
            ef: c.ef,
            ls: c.ls,
            lf: c.lf,
            holgura: c.holgura,
          },
        }),
      ),
    );
  }
}
