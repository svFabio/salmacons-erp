import { Injectable } from '@nestjs/common';
import { EstadoObra, Prisma, Proyecto } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ProyectoResumen extends Proyecto {
  clienteNombre: string;
  presupuestoVigente: number;
}

@Injectable()
export class ProyectosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(proyectoIdsFiltro?: string[]): Promise<ProyectoResumen[]> {
    const where: Prisma.ProyectoWhereInput = proyectoIdsFiltro
      ? { id: { in: proyectoIdsFiltro } }
      : {};
    const proyectos = await this.prisma.proyecto.findMany({
      where,
      include: {
        cliente: { select: { razonSocial: true } },
        presupuestoVersiones: {
          orderBy: { numeroVersion: 'desc' },
          take: 1,
          select: { montoTotal: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return proyectos.map((p) => ({
      id: p.id,
      clienteId: p.clienteId,
      nombre: p.nombre,
      ubicacion: p.ubicacion,
      fechaInicio: p.fechaInicio,
      plazoDias: p.plazoDias,
      estado: p.estado,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      clienteNombre: p.cliente.razonSocial,
      presupuestoVigente: Number(p.presupuestoVersiones[0]?.montoTotal ?? 0),
    }));
  }

  async findById(id: string): Promise<Proyecto | null> {
    return this.prisma.proyecto.findUnique({ where: { id } });
  }

  async createWithInitialVersion(data: {
    clienteId: string;
    nombre: string;
    ubicacion: string;
    fechaInicio: Date;
    plazoDias: number;
  }): Promise<Proyecto> {
    return this.prisma.proyecto.create({
      data: {
        ...data,
        estado: EstadoObra.PLANIFICACION,
        presupuestoVersiones: {
          create: { numeroVersion: 1 },
        },
      },
    });
  }

  async update(
    id: string,
    data: { estado?: EstadoObra; nombre?: string },
  ): Promise<Proyecto> {
    return this.prisma.proyecto.update({ where: { id }, data });
  }
}
