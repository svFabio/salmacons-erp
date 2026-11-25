import { Injectable } from '@nestjs/common';
import {
  EstadoPresupuesto,
  ItemObra,
  OrdenCambio,
  PresupuestoRubro,
  PresupuestoVersion,
  Prisma,
  TipoInsumo,
} from '@prisma/client';
import { AppError } from '../common/errors/app.error';
import {
  calcularCascadaCaboco,
  calcularExplosionInsumos,
  calcularLineaApu,
  CascadaCabocoOutput,
  InsumoExplosionOutput,
} from '../domain/apu.engine';
import {
  optimizarCortesAcero,
  ResultadoCorteDiametro,
} from '../domain/acero.engine';
import { calcularComputosMetricos } from '../domain/computos.engine';
import {
  CrearItemObraDto,
  CrearOrdenCambioDto,
  CrearRubroDto,
  GuardarApuDto,
  GuardarComputosDto,
  OptimizarAceroDto,
} from './dto/presupuesto.dto';
import {
  PresupuestosRepository,
  type VersionCompleta,
} from './presupuestos.repository';

export type { VersionCompleta };

const ESCALA_DECIMAL_MONTO = 2;

@Injectable()
export class PresupuestosService {
  constructor(private readonly repo: PresupuestosRepository) {}

  private async recalcularMontoTotalVersion(versionId: string): Promise<void> {
    const version = await this.repo.findVersionById(versionId);
    if (!version) {
      return;
    }
    const total = version.rubros.reduce(
      (acc, rubro) =>
        rubro.items.reduce(
          (sum, it) =>
            sum.plus(
              new Prisma.Decimal(it.volumenNeto).mul(
                new Prisma.Decimal(it.precioUnitario),
              ),
            ),
          acc,
        ),
      new Prisma.Decimal(0),
    );
    await this.repo.updateMontoTotalVersion(
      versionId,
      total.toDecimalPlaces(ESCALA_DECIMAL_MONTO),
    );
  }

  private assertEditable(estado: EstadoPresupuesto): void {
    if (estado !== EstadoPresupuesto.BORRADOR) {
      throw new AppError(
        'La versión aprobada o histórica es de solo lectura; cree una nueva revisión o una orden de cambio',
        409,
        'PRESUPUESTO_CONGELADO',
      );
    }
  }

  async listarVersiones(proyectoId: string): Promise<VersionCompleta[]> {
    return this.repo.findVersionesByProyecto(proyectoId);
  }

  async crearRubro(dto: CrearRubroDto): Promise<PresupuestoRubro> {
    const version = await this.repo.findVersionById(dto.versionId);
    if (!version) {
      throw new AppError(
        'Versión de presupuesto no encontrada',
        404,
        'VERSION_NO_ENCONTRADA',
      );
    }
    this.assertEditable(version.estado);
    return this.repo.createRubro(dto);
  }

  async crearItem(dto: CrearItemObraDto): Promise<ItemObra> {
    const rubro = await this.repo.findRubroConVersion(dto.rubroId);
    if (!rubro) {
      throw new AppError(
        'Rubro de presupuesto no encontrado',
        404,
        'RUBRO_NO_ENCONTRADO',
      );
    }
    this.assertEditable(rubro.version.estado);
    return this.repo.createItem(dto);
  }

  async guardarComputos(
    itemId: string,
    dto: GuardarComputosDto,
  ): Promise<ItemObra> {
    const item = await this.repo.findItemConApu(itemId);
    if (!item) {
      throw new AppError(
        'Ítem de obra no encontrado',
        404,
        'ITEM_NO_ENCONTRADO',
      );
    }
    this.assertEditable(item.rubro.version.estado);

    const volumenRedondeado = calcularComputosMetricos(
      dto.esCimientoCorrido,
      dto.filas,
    );
    const actualizado = await this.repo.updateComputos(
      itemId,
      volumenRedondeado,
      {
        esCimientoCorrido: dto.esCimientoCorrido,
        filas: dto.filas.map((f) => ({
          elemento: f.elemento,
          veces: f.veces,
          largo: f.largo,
          altoOAncho: f.altoOAncho,
          profundidad: f.profundidad ?? null,
          vanos: f.vanos,
        })),
      },
    );
    await this.recalcularMontoTotalVersion(item.rubro.versionId);
    return actualizado;
  }

  async guardarApu(
    itemId: string,
    dto: GuardarApuDto,
  ): Promise<{ item: ItemObra; cascada: CascadaCabocoOutput }> {
    const item = await this.repo.findItemConApu(itemId);
    if (!item) {
      throw new AppError(
        'Ítem de obra no encontrado',
        404,
        'ITEM_NO_ENCONTRADO',
      );
    }
    this.assertEditable(item.rubro.version.estado);

    const insumoIds = dto.lineas.map((l) => l.insumoId);
    if (new Set(insumoIds).size !== insumoIds.length) {
      throw new AppError(
        'Este insumo ya forma parte de la partida',
        400,
        'APU_INSUMO_DUPLICADO',
      );
    }

    const insumosMap = await this.repo.findInsumosByIds(insumoIds);
    let mat = 0;
    let mo = 0;
    let eq = 0;

    const lineasCalculadas = dto.lineas.map((l) => {
      const info = insumosMap.get(l.insumoId);
      if (!info) {
        throw new AppError(
          `Insumo ${l.insumoId} no encontrado`,
          404,
          'INSUMO_NO_ENCONTRADO',
        );
      }
      const subtotal = calcularLineaApu({
        rendimiento: l.rendimiento,
        factorMerma: l.factorMerma,
        precioUnitario: info.precioBase,
      });
      if (info.tipo === TipoInsumo.MATERIAL) mat += subtotal;
      else if (info.tipo === TipoInsumo.MANO_OBRA) mo += subtotal;
      else eq += subtotal;
      return { ...l, subtotal };
    });

    const cascada = calcularCascadaCaboco({
      subtotalMateriales: mat,
      subtotalManoObra: mo,
      subtotalEquipos: eq,
    });

    const itemActualizado = await this.repo.replaceApu(
      itemId,
      cascada.precioUnitarioTotal,
      lineasCalculadas,
    );
    await this.recalcularMontoTotalVersion(item.rubro.versionId);
    return { item: itemActualizado, cascada };
  }

  async optimizarAcero(
    itemId: string,
    dto: OptimizarAceroDto,
  ): Promise<ResultadoCorteDiametro[]> {
    const item = await this.repo.findItemConApu(itemId);
    if (!item) {
      throw new AppError(
        'Ítem de obra no encontrado',
        404,
        'ITEM_NO_ENCONTRADO',
      );
    }
    this.assertEditable(item.rubro.version.estado);

    const resultados = optimizarCortesAcero(dto.cortes);
    const mermaPorDiametro = new Map<
      number,
      { barras: number; mermaPct: number }
    >();
    for (const r of resultados) {
      mermaPorDiametro.set(r.diametroMm, {
        barras: r.barrasRequeridas,
        mermaPct: r.mermaPct,
      });
    }
    await this.repo.saveCortesAcero(
      itemId,
      dto.cortes.map((c) => ({
        diametroMm: c.diametroMm,
        longitudPiezaM: c.longitudPiezaM,
        cantidadPiezas: c.cantidadPiezas,
        barras12mRequeridas: mermaPorDiametro.get(c.diametroMm)?.barras ?? 0,
        mermaPct: mermaPorDiametro.get(c.diametroMm)?.mermaPct ?? 0,
      })),
    );
    return resultados;
  }

  async aprobarVersion(versionId: string): Promise<PresupuestoVersion> {
    const version = await this.repo.findVersionById(versionId);
    if (!version) {
      throw new AppError('Versión no encontrada', 404, 'VERSION_NO_ENCONTRADA');
    }
    this.assertEditable(version.estado);
    return this.repo.transicionarVersionAprobada(
      versionId,
      version.proyectoId,
      EstadoPresupuesto.APROBADA,
      EstadoPresupuesto.APROBADA,
      EstadoPresupuesto.HISTORICA,
    );
  }

  async clonarVersion(versionId: string): Promise<PresupuestoVersion> {
    const version = await this.repo.findVersionById(versionId);
    if (!version) {
      throw new AppError('Versión no encontrada', 404, 'VERSION_NO_ENCONTRADA');
    }
    const maxNumero = await this.repo.findMaxNumeroVersion(version.proyectoId);
    return this.repo.clonarVersion(
      version,
      maxNumero + 1,
      EstadoPresupuesto.BORRADOR,
    );
  }

  async explosionInsumos(versionId: string): Promise<InsumoExplosionOutput[]> {
    const items = await this.repo.findItemsConApuPorVersion(versionId);
    return calcularExplosionInsumos(
      items.map((it) => ({
        volumenNeto: Number(it.volumenNeto),
        composiciones: it.composicionesApu.map((c) => ({
          insumoId: c.insumoId,
          codigo: c.insumo.codigo,
          descripcion: c.insumo.descripcion,
          unidad: c.insumo.unidad,
          rendimiento: Number(c.rendimiento),
          factorMerma: Number(c.factorMerma),
          precioBase: Number(c.insumo.precioBase),
        })),
      })),
    );
  }

  async registrarOrdenCambio(dto: CrearOrdenCambioDto): Promise<OrdenCambio> {
    if (dto.montoAdicional === 0) {
      throw new AppError(
        'El monto adicional no puede ser cero',
        400,
        'OC_MONTO_INVALIDO',
      );
    }
    return this.repo.createOrdenCambio(dto);
  }

  async listarOrdenesCambio(proyectoId: string): Promise<OrdenCambio[]> {
    return this.repo.findOrdenesCambio(proyectoId);
  }
}
