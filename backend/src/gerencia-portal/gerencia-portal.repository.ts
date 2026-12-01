import { Injectable } from '@nestjs/common';
import { EstadoObra } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ProyectoKpiRaw {
  id: string;
  nombre: string;
  estado: EstadoObra;
  fechaInicio: Date;
  plazoDias: number;
  presupuestoTotal: number;
  valorGanadoEv: number;
  costoRealMateriales: number;
  costoRealManoObra: number;
  alertasRop: number;
  contratosEnRojo: number;
}

export interface PortalClientePublicoDto {
  proyectoNombre: string;
  ubicacion: string;
  estado: EstadoObra;
  avanceGlobalPct: number;
  etapas: { nombre: string; porcentaje: number }[];
  fotos: { url: string; descripcion: string | null; tomadaEn: Date }[];
}

@Injectable()
export class GerenciaPortalRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findCarteraActivaKpis(
    incluirHistoricas = false,
  ): Promise<ProyectoKpiRaw[]> {
    const proyectos = await this.prisma.proyecto.findMany({
      where: incluirHistoricas ? {} : { estado: { not: EstadoObra.ENTREGADA } },
      include: {
        presupuestoVersiones: {
          orderBy: { numeroVersion: 'desc' },
          take: 1,
          include: {
            rubros: {
              include: {
                items: {
                  include: { avances: { select: { montoEjecutado: true } } },
                },
              },
            },
          },
        },
        kardexSaldos: {
          include: {
            insumo: { select: { stockMinimo: true } },
            movimientos: {
              where: { tipo: 'EGRESO' },
              select: { cantidad: true, costoUnitario: true },
            },
          },
        },
        planillas: {
          where: { aprobada: true },
          select: { totalLiquido: true },
        },
        contratosDestajo: {
          include: {
            avances: {
              orderBy: { fecha: 'desc' },
              take: 1,
              select: { semaforo: true },
            },
          },
        },
      },
    });

    return proyectos.map((p) => {
      const version = p.presupuestoVersiones[0];
      const presupuestoTotal = Number(version?.montoTotal ?? 0);
      const valorGanadoEv = (version?.rubros ?? []).reduce(
        (accR, r) =>
          accR +
          r.items.reduce(
            (accI, it) =>
              accI +
              it.avances.reduce(
                (accA, av) => accA + Number(av.montoEjecutado),
                0,
              ),
            0,
          ),
        0,
      );

      let costoRealMateriales = 0;
      let alertasRop = 0;
      for (const k of p.kardexSaldos) {
        if (Number(k.saldoCantidad) <= Number(k.insumo.stockMinimo)) {
          alertasRop += 1;
        }
        costoRealMateriales += k.movimientos.reduce(
          (acc, m) => acc + Number(m.cantidad) * Number(m.costoUnitario),
          0,
        );
      }

      const costoRealManoObra = p.planillas.reduce(
        (acc, pl) => acc + Number(pl.totalLiquido),
        0,
      );
      const contratosEnRojo = p.contratosDestajo.filter(
        (c) => c.avances[0]?.semaforo === 'ROJO',
      ).length;

      return {
        id: p.id,
        nombre: p.nombre,
        estado: p.estado,
        fechaInicio: p.fechaInicio,
        plazoDias: p.plazoDias,
        presupuestoTotal,
        valorGanadoEv,
        costoRealMateriales,
        costoRealManoObra,
        alertasRop,
        contratosEnRojo,
      };
    });
  }

  async createEnlaceCliente(
    proyectoId: string,
    tokenHash: string,
    expiraEn: Date | null,
  ): Promise<{ id: string }> {
    return this.prisma.enlaceCliente.create({
      data: { proyectoId, tokenHash, expiraEn, activo: true },
      select: { id: true },
    });
  }

  async revocarEnlaces(proyectoId: string): Promise<void> {
    await this.prisma.enlaceCliente.updateMany({
      where: { proyectoId, activo: true },
      data: { activo: false },
    });
  }

  async findPortalPorTokenHash(tokenHash: string): Promise<{
    expiraEn: Date | null;
    activo: boolean;
    portal: PortalClientePublicoDto;
  } | null> {
    const enlace = await this.prisma.enlaceCliente.findUnique({
      where: { tokenHash },
      include: {
        proyecto: {
          include: {
            presupuestoVersiones: {
              orderBy: { numeroVersion: 'desc' },
              take: 1,
              include: {
                rubros: {
                  orderBy: { orden: 'asc' },
                  include: {
                    items: {
                      include: {
                        avances: {
                          include: {
                            fotos: {
                              where: { visibleCliente: true },
                              orderBy: { tomadaEn: 'desc' },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!enlace) {
      return null;
    }

    const version = enlace.proyecto.presupuestoVersiones[0];
    let totalVolumen = 0;
    let totalEjecutadoVol = 0;
    const etapas: { nombre: string; porcentaje: number }[] = [];
    const fotos: { url: string; descripcion: string | null; tomadaEn: Date }[] =
      [];

    for (const rubro of version?.rubros ?? []) {
      let rVol = 0;
      let rEjec = 0;
      for (const item of rubro.items) {
        const vol = Number(item.volumenNeto);
        const ejec = item.avances.reduce(
          (acc, a) => acc + Number(a.cantidadEjecutada),
          0,
        );
        rVol += vol;
        rEjec += Math.min(vol, ejec);
        for (const av of item.avances) {
          for (const f of av.fotos) {
            fotos.push({
              url: f.cloudinaryUrl,
              descripcion: f.descripcion,
              tomadaEn: f.tomadaEn,
            });
          }
        }
      }
      totalVolumen += rVol;
      totalEjecutadoVol += rEjec;
      const pct =
        rVol > 0 ? Math.min(100, Math.round((rEjec / rVol) * 1000) / 10) : 0;
      etapas.push({ nombre: rubro.nombre, porcentaje: pct });
    }

    const avanceGlobalPct =
      totalVolumen > 0
        ? Math.min(
            100,
            Math.round((totalEjecutadoVol / totalVolumen) * 1000) / 10,
          )
        : 0;

    return {
      expiraEn: enlace.expiraEn,
      activo: enlace.activo,
      portal: {
        proyectoNombre: enlace.proyecto.nombre,
        ubicacion: enlace.proyecto.ubicacion,
        estado: enlace.proyecto.estado,
        avanceGlobalPct,
        etapas,
        fotos,
      },
    };
  }
}
