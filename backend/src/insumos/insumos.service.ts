import { Injectable } from '@nestjs/common';
import { Insumo, TipoInsumo } from '@prisma/client';
import { AppError } from '../common/errors/app.error';
import { InsumosRepository } from './insumos.repository';
import {
  ActualizarInsumoDto,
  CrearInsumoDto,
  FilaImportacionInsumoDto,
} from './dto/insumo.dto';

export interface ResultadoImportacionInsumos {
  procesados: number;
  creados: number;
  actualizados: number;
  errores: { fila: number; codigo: string; motivo: string }[];
}

@Injectable()
export class InsumosService {
  constructor(private readonly repo: InsumosRepository) {}

  async findAll(
    tipo?: TipoInsumo,
    incluirInactivos = false,
  ): Promise<Insumo[]> {
    return this.repo.findAll(tipo, incluirInactivos);
  }

  async create(dto: CrearInsumoDto): Promise<Insumo> {
    const existing = await this.repo.findByCodigo(dto.codigo);
    if (existing) {
      throw new AppError(
        `El código de insumo ${dto.codigo} ya se encuentra registrado`,
        409,
        'INSUMO_DUPLICADO',
      );
    }
    return this.repo.create(dto);
  }

  async update(id: string, dto: ActualizarInsumoDto): Promise<Insumo> {
    const insumo = await this.repo.findById(id);
    if (!insumo) {
      throw new AppError(
        `Insumo ${id} no encontrado`,
        404,
        'INSUMO_NO_ENCONTRADO',
      );
    }
    if (dto.codigo && dto.codigo !== insumo.codigo) {
      const duplicado = await this.repo.findByCodigo(dto.codigo);
      if (duplicado && duplicado.id !== id) {
        throw new AppError(
          `El código de insumo ${dto.codigo} ya se encuentra registrado`,
          409,
          'INSUMO_DUPLICADO',
        );
      }
    }
    return this.repo.update(id, dto);
  }

  async removeOrInactivate(id: string): Promise<{ archivado: boolean }> {
    const insumo = await this.repo.findById(id);
    if (!insumo) {
      throw new AppError(
        `Insumo ${id} no encontrado`,
        404,
        'INSUMO_NO_ENCONTRADO',
      );
    }
    const conHistorial = await this.repo.hasHistorial(id);
    if (conHistorial) {
      await this.repo.inactivate(id);
      return { archivado: true };
    }
    await this.repo.delete(id);
    return { archivado: false };
  }

  async importarCatalogo(
    filas: FilaImportacionInsumoDto[],
  ): Promise<ResultadoImportacionInsumos> {
    let creados = 0;
    let actualizados = 0;
    const errores: { fila: number; codigo: string; motivo: string }[] = [];

    for (let i = 0; i < filas.length; i += 1) {
      const fila = filas[i];
      if (fila.precioBase <= 0) {
        errores.push({
          fila: i + 1,
          codigo: fila.codigo,
          motivo: 'El precio base debe ser mayor a cero',
        });
        continue;
      }
      const existente = await this.repo.findByCodigo(fila.codigo);
      if (existente) {
        await this.repo.update(existente.id, {
          descripcion: fila.descripcion,
          tipo: fila.tipo,
          unidad: fila.unidad,
          precioBase: fila.precioBase,
          stockMinimo: fila.stockMinimo,
          proveedor: fila.proveedor,
        });
        actualizados += 1;
      } else {
        await this.repo.create(fila);
        creados += 1;
      }
    }

    return {
      procesados: creados + actualizados,
      creados,
      actualizados,
      errores,
    };
  }
}
