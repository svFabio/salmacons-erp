import { Injectable } from '@nestjs/common';
import { Proyecto, RolUsuario } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { assertAccesoProyecto } from '../common/guards/proyecto-access.helper';
import { ProyectoNotFoundError } from '../common/errors/app.error';
import {
  ProyectosRepository,
  type ProyectoResumen,
} from './proyectos.repository';
import {
  ActualizarEstadoProyectoDto,
  CrearProyectoDto,
} from './dto/proyecto.dto';

export type { ProyectoResumen };

@Injectable()
export class ProyectosService {
  constructor(private readonly repo: ProyectosRepository) {}

  async findAllForUser(user: AuthUser): Promise<ProyectoResumen[]> {
    const esGerencial =
      user.rol === RolUsuario.ADMIN || user.rol === RolUsuario.GERENTE;
    const filtro = esGerencial ? undefined : (user.proyectosAsignados ?? []);
    return this.repo.findAll(filtro);
  }

  async findByIdForUser(id: string, user: AuthUser): Promise<Proyecto> {
    assertAccesoProyecto(user, id);
    const proyecto = await this.repo.findById(id);
    if (!proyecto) {
      throw new ProyectoNotFoundError(id);
    }
    return proyecto;
  }

  async create(dto: CrearProyectoDto): Promise<Proyecto> {
    return this.repo.createWithInitialVersion({
      clienteId: dto.clienteId,
      nombre: dto.nombre,
      ubicacion: dto.ubicacion,
      fechaInicio: new Date(dto.fechaInicio),
      plazoDias: dto.plazoDias,
    });
  }

  async update(
    id: string,
    dto: ActualizarEstadoProyectoDto,
  ): Promise<Proyecto> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new ProyectoNotFoundError(id);
    }
    return this.repo.update(id, dto);
  }
}
