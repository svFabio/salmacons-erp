import { Injectable } from '@nestjs/common';
import { Insumo, Prisma, TipoInsumo } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActualizarInsumoDto, CrearInsumoDto } from './dto/insumo.dto';

@Injectable()
export class InsumosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    tipo?: TipoInsumo,
    incluirInactivos = false,
  ): Promise<Insumo[]> {
    const where: Prisma.InsumoWhereInput = {
      ...(tipo ? { tipo } : {}),
      ...(incluirInactivos ? {} : { activo: true }),
    };
    return this.prisma.insumo.findMany({ where, orderBy: { codigo: 'asc' } });
  }

  async findById(id: string): Promise<Insumo | null> {
    return this.prisma.insumo.findUnique({ where: { id } });
  }

  async findByCodigo(codigo: string): Promise<Insumo | null> {
    return this.prisma.insumo.findUnique({ where: { codigo } });
  }

  async hasHistorial(id: string): Promise<boolean> {
    const [apuCount, kardexCount] = await Promise.all([
      this.prisma.composicionApu.count({ where: { insumoId: id } }),
      this.prisma.kardexSaldo.count({ where: { insumoId: id } }),
    ]);
    return apuCount > 0 || kardexCount > 0;
  }

  async create(dto: CrearInsumoDto): Promise<Insumo> {
    return this.prisma.insumo.create({
      data: {
        codigo: dto.codigo,
        descripcion: dto.descripcion,
        tipo: dto.tipo,
        unidad: dto.unidad,
        precioBase: dto.precioBase,
        stockMinimo: dto.stockMinimo ?? 0,
        proveedor: dto.proveedor,
      },
    });
  }

  async update(id: string, dto: ActualizarInsumoDto): Promise<Insumo> {
    return this.prisma.insumo.update({ where: { id }, data: dto });
  }

  async inactivate(id: string): Promise<Insumo> {
    return this.prisma.insumo.update({
      where: { id },
      data: { activo: false },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.insumo.delete({ where: { id } });
  }
}
