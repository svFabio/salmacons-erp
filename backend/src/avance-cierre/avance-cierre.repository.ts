import { Injectable } from '@nestjs/common';
import {
  ActaRecepcion,
  AvanceItem,
  CertificadoAvance,
  EstadoObra,
  EstadoPresupuesto,
  LiquidacionFinal,
  Prisma,
  TipoRecepcion,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  FotoAvanceDto,
  ObservacionActaDto,
  RegistrarActaDto,
  RegistrarAvanceItemDto,
} from './dto/avance-cierre.dto';

export interface ItemConAvance {
  id: string;
  volumenNeto: Prisma.Decimal;
  precioUnitario: Prisma.Decimal;
  rubro: { version: { proyectoId: string } };
  avances: { cantidadEjecutada: Prisma.Decimal }[];
}

@Injectable()
export class AvanceCierreRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findItemConAvances(itemId: string): Promise<ItemConAvance | null> {
    return this.prisma.itemObra.findUnique({
      where: { id: itemId },
      select: {
        id: true,
        volumenNeto: true,
        precioUnitario: true,
        rubro: { select: { version: { select: { proyectoId: true } } } },
        avances: { select: { cantidadEjecutada: true } },
      },
    });
  }

  async findAvanceById(id: string): Promise<AvanceItem | null> {
    return this.prisma.avanceItem.findUnique({ where: { id } });
  }

  async createAvanceConFotos(
    dto: RegistrarAvanceItemDto,
    montoEjecutado: number,
  ): Promise<AvanceItem> {
    const fotos: FotoAvanceDto[] = dto.fotos ?? [];
    return this.prisma.avanceItem.create({
      data: {
        id: dto.id,
        itemId: dto.itemId,
        fecha: new Date(dto.fecha),
        cantidadEjecutada: dto.cantidadEjecutada,
        montoEjecutado,
        ...(fotos.length > 0
          ? {
              fotos: {
                create: fotos.map((f) => ({
                  id: f.id,
                  cloudinaryUrl: f.cloudinaryUrl,
                  descripcion: f.descripcion,
                  visibleCliente: f.visibleCliente,
                })),
              },
            }
          : {}),
      },
      include: { fotos: true },
    });
  }

  async findAvancesSinCertificar(proyectoId: string): Promise<AvanceItem[]> {
    return this.prisma.avanceItem.findMany({
      where: {
        certificadoId: null,
        item: { rubro: { version: { proyectoId } } },
      },
    });
  }

  async findPresupuestoTotalAprobado(proyectoId: string): Promise<number> {
    const version = await this.prisma.presupuestoVersion.findFirst({
      where: { proyectoId, estado: EstadoPresupuesto.APROBADA },
      orderBy: { numeroVersion: 'desc' },
    });
    if (version) {
      return Number(version.montoTotal);
    }
    const ultima = await this.prisma.presupuestoVersion.findFirst({
      where: { proyectoId },
      orderBy: { numeroVersion: 'desc' },
    });
    return Number(ultima?.montoTotal ?? 0);
  }

  async findTotalEjecutadoProyecto(proyectoId: string): Promise<number> {
    const agg = await this.prisma.avanceItem.aggregate({
      where: { item: { rubro: { version: { proyectoId } } } },
      _sum: { montoEjecutado: true },
    });
    return Number(agg._sum.montoEjecutado ?? 0);
  }

  async emitirCertificado(
    proyectoId: string,
    fechaCorte: Date,
    montoPeriodo: number,
    porcentajeAcumulado: number,
    avanceIds: string[],
  ): Promise<CertificadoAvance> {
    const maxCert = await this.prisma.certificadoAvance.aggregate({
      where: { proyectoId },
      _max: { numeroCorrelativo: true },
    });
    const nextNum = (maxCert._max.numeroCorrelativo ?? 0) + 1;

    return this.prisma.$transaction(async (tx) => {
      const cert = await tx.certificadoAvance.create({
        data: {
          proyectoId,
          numeroCorrelativo: nextNum,
          fechaCorte,
          montoPeriodo,
          porcentajeAcumulado,
        },
      });
      await tx.avanceItem.updateMany({
        where: { id: { in: avanceIds } },
        data: { certificadoId: cert.id },
      });
      return cert;
    });
  }

  async findActasProyecto(proyectoId: string): Promise<ActaRecepcion[]> {
    return this.prisma.actaRecepcion.findMany({ where: { proyectoId } });
  }

  async upsertActaYActualizarObra(
    dto: RegistrarActaDto,
    nuevoEstadoObra: EstadoObra,
  ): Promise<ActaRecepcion> {
    const obsJson: Prisma.InputJsonValue = dto.observaciones.map(
      (o: ObservacionActaDto) => ({
        descripcion: o.descripcion,
        responsable: o.responsable,
        subsanada: o.subsanada,
      }),
    );

    return this.prisma.$transaction(async (tx) => {
      const acta = await tx.actaRecepcion.upsert({
        where: {
          proyectoId_tipo: { proyectoId: dto.proyectoId, tipo: dto.tipo },
        },
        update: {
          fechaActa: new Date(dto.fechaActa),
          diasGarantia: dto.diasGarantia ?? 90,
          observaciones: obsJson,
        },
        create: {
          proyectoId: dto.proyectoId,
          tipo: dto.tipo,
          fechaActa: new Date(dto.fechaActa),
          diasGarantia: dto.diasGarantia ?? 90,
          observaciones: obsJson,
        },
      });
      await tx.proyecto.update({
        where: { id: dto.proyectoId },
        data: { estado: nuevoEstadoObra },
      });
      return acta;
    });
  }

  async findAdicionalesAprobados(proyectoId: string): Promise<number> {
    const agg = await this.prisma.ordenCambio.aggregate({
      where: { proyectoId, aprobada: true },
      _sum: { montoAdicional: true },
    });
    return Number(agg._sum.montoAdicional ?? 0);
  }

  async upsertLiquidacionFinal(data: {
    proyectoId: string;
    montoContratado: number;
    montoAdicionales: number;
    montoEjecutado: number;
    saldoFinal: number;
  }): Promise<LiquidacionFinal> {
    return this.prisma.liquidacionFinal.upsert({
      where: { proyectoId: data.proyectoId },
      update: { ...data, aprobadaEn: new Date() },
      create: { ...data, aprobadaEn: new Date() },
    });
  }

  async findActaPorTipo(
    proyectoId: string,
    tipo: TipoRecepcion,
  ): Promise<ActaRecepcion | null> {
    return this.prisma.actaRecepcion.findUnique({
      where: { proyectoId_tipo: { proyectoId, tipo } },
    });
  }
}
