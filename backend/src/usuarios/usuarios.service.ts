import { Injectable } from '@nestjs/common';
import { Prisma, RolUsuario } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { UsuariosRepository } from './usuarios.repository';
import { CrearUsuarioDto } from './dto/crear-usuario.dto';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto';
import {
  sinPassword,
  UsuarioConAsignaciones,
  UsuarioSinPassword,
} from './usuarios.types';
import {
  AppError,
  UsuarioAlreadyExistsError,
  UsuarioNotFoundError,
} from '../common/errors/app.error';

export const BCRYPT_SALT_ROUNDS = 10;

@Injectable()
export class UsuariosService {
  constructor(private readonly usuariosRepository: UsuariosRepository) {}

  private validarAsignacionDeCampo(
    rol: RolUsuario,
    proyectoIds?: string[],
  ): void {
    const esRolDeCampo =
      rol === RolUsuario.CAPATAZ || rol === RolUsuario.ALMACENERO;
    if (esRolDeCampo && (!proyectoIds || proyectoIds.length === 0)) {
      throw new AppError(
        'Debe asignar al menos un frente de obra para este rol',
        400,
        'OBRA_ASIGNACION_REQUERIDA',
      );
    }
  }

  async create(dto: CrearUsuarioDto): Promise<UsuarioSinPassword> {
    const existing = await this.usuariosRepository.findByEmail(dto.email);
    if (existing) {
      throw new UsuarioAlreadyExistsError(dto.email);
    }

    this.validarAsignacionDeCampo(dto.rol, dto.proyectoIds);

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);
    const usuario = await this.usuariosRepository.create(
      {
        email: dto.email,
        nombreCompleto: dto.nombreCompleto,
        rol: dto.rol,
        passwordHash,
      },
      dto.proyectoIds ?? [],
    );

    return sinPassword(usuario);
  }

  async findAll(): Promise<UsuarioSinPassword[]> {
    const usuarios = await this.usuariosRepository.findAll();
    return usuarios.map((u) => sinPassword(u));
  }

  async findById(id: string): Promise<UsuarioSinPassword> {
    const usuario = await this.usuariosRepository.findById(id);
    if (!usuario) {
      throw new UsuarioNotFoundError(id);
    }
    return sinPassword(usuario);
  }

  async findByEmailForAuth(
    email: string,
  ): Promise<UsuarioConAsignaciones | null> {
    return this.usuariosRepository.findByEmail(email);
  }

  async update(
    id: string,
    dto: ActualizarUsuarioDto,
  ): Promise<UsuarioSinPassword> {
    const actual = await this.usuariosRepository.findById(id);
    if (!actual) {
      throw new UsuarioNotFoundError(id);
    }

    const rolFinal = dto.rol ?? actual.rol;
    if (dto.proyectoIds !== undefined || dto.rol !== undefined) {
      const proyectosFinal =
        dto.proyectoIds ?? actual.asignaciones?.map((a) => a.proyectoId);
      this.validarAsignacionDeCampo(rolFinal, proyectosFinal);
    }

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS)
      : undefined;
    const dataToUpdate: Prisma.UsuarioUpdateInput = {
      nombreCompleto: dto.nombreCompleto,
      rol: dto.rol,
      activo: dto.activo,
      passwordHash,
    };

    const updated = await this.usuariosRepository.update(
      id,
      dataToUpdate,
      dto.proyectoIds,
    );
    return sinPassword(updated);
  }

  async registrarIntentoFallido(
    id: string,
    intentos: number,
    bloqueadoHasta: Date | null,
  ): Promise<void> {
    await this.usuariosRepository.registrarIntentoFallido(
      id,
      intentos,
      bloqueadoHasta,
    );
  }

  async reiniciarIntentos(id: string): Promise<void> {
    await this.usuariosRepository.reiniciarIntentos(id);
  }
}
