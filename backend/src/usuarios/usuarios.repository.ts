import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, Usuario } from '@prisma/client';
import { UsuarioConAsignaciones } from './usuarios.types';

@Injectable()
export class UsuariosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: Prisma.UsuarioCreateInput,
    proyectoIds: string[] = [],
  ): Promise<UsuarioConAsignaciones> {
    return this.prisma.usuario.create({
      data: {
        ...data,
        ...(proyectoIds.length > 0
          ? {
              asignaciones: {
                create: proyectoIds.map((proyectoId) => ({ proyectoId })),
              },
            }
          : {}),
      },
      include: { asignaciones: { select: { proyectoId: true } } },
    });
  }

  async findAll(): Promise<UsuarioConAsignaciones[]> {
    return this.prisma.usuario.findMany({
      include: { asignaciones: { select: { proyectoId: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<UsuarioConAsignaciones | null> {
    return this.prisma.usuario.findUnique({
      where: { id },
      include: { asignaciones: { select: { proyectoId: true } } },
    });
  }

  async findByEmail(email: string): Promise<UsuarioConAsignaciones | null> {
    return this.prisma.usuario.findUnique({
      where: { email },
      include: { asignaciones: { select: { proyectoId: true } } },
    });
  }

  async update(
    id: string,
    data: Prisma.UsuarioUpdateInput,
    proyectoIds?: string[],
  ): Promise<UsuarioConAsignaciones> {
    if (proyectoIds !== undefined) {
      return this.prisma.$transaction(async (tx) => {
        await tx.proyectoAsignacion.deleteMany({ where: { usuarioId: id } });
        if (proyectoIds.length > 0) {
          await tx.proyectoAsignacion.createMany({
            data: proyectoIds.map((proyectoId) => ({
              usuarioId: id,
              proyectoId,
            })),
          });
        }
        return tx.usuario.update({
          where: { id },
          data,
          include: { asignaciones: { select: { proyectoId: true } } },
        });
      });
    }

    return this.prisma.usuario.update({
      where: { id },
      data,
      include: { asignaciones: { select: { proyectoId: true } } },
    });
  }

  async registrarIntentoFallido(
    id: string,
    intentosFallidos: number,
    bloqueadoHasta: Date | null,
  ): Promise<Usuario> {
    return this.prisma.usuario.update({
      where: { id },
      data: { intentosFallidos, bloqueadoHasta },
    });
  }

  async reiniciarIntentos(id: string): Promise<Usuario> {
    return this.prisma.usuario.update({
      where: { id },
      data: { intentosFallidos: 0, bloqueadoHasta: null },
    });
  }
}
