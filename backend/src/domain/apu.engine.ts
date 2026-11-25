import { AppError } from '../common/errors/app.error';

export const MAX_MERMA_APU = 0.3;
export const CABOCO_CARGAS_SOCIALES_PCT = 0.55;
export const CABOCO_GASTOS_GENERALES_PCT = 0.1;
export const CABOCO_UTILIDAD_PCT = 0.1;
export const CABOCO_IMPUESTO_IT_IVA_PCT = 0.0309;

export interface LineaApuInput {
  rendimiento: number;
  factorMerma: number;
  precioUnitario: number;
}

export interface CascadaCabocoInput {
  subtotalMateriales: number;
  subtotalManoObra: number;
  subtotalEquipos: number;
}

export interface CascadaCabocoOutput {
  costoDirecto: number;
  cargasSociales: number;
  gastosGenerales: number;
  utilidad: number;
  impuestos: number;
  precioUnitarioTotal: number;
}

export interface PartidaExplosionInput {
  volumenNeto: number;
  composiciones: {
    insumoId: string;
    codigo: string;
    descripcion: string;
    unidad: string;
    rendimiento: number;
    factorMerma: number;
    precioBase: number;
  }[];
}

export interface InsumoExplosionOutput {
  insumoId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidadTotal: number;
  montoEstimado: number;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Calcula el costo parcial de una línea APU aplicando el factor de merma normado. */
export function calcularLineaApu(input: LineaApuInput): number {
  if (input.rendimiento <= 0) {
    throw new AppError(
      'El rendimiento debe ser mayor a cero',
      400,
      'APU_RENDIMIENTO_INVALIDO',
    );
  }
  if (input.factorMerma < 0 || input.factorMerma > MAX_MERMA_APU) {
    throw new AppError(
      'La merma permitida es de 0% a 30%',
      400,
      'APU_MERMA_FUERA_RANGO',
    );
  }
  if (input.precioUnitario <= 0) {
    throw new AppError(
      'El precio unitario debe ser mayor a cero',
      400,
      'APU_PRECIO_INVALIDO',
    );
  }
  return round4(
    input.rendimiento * (1 + input.factorMerma) * input.precioUnitario,
  );
}

/** Calcula la cascada de costos directos e indirectos según coeficientes CABOCO. */
export function calcularCascadaCaboco(
  input: CascadaCabocoInput,
): CascadaCabocoOutput {
  const costoDirecto = round2(
    input.subtotalMateriales + input.subtotalManoObra + input.subtotalEquipos,
  );
  const cargasSociales = round2(
    input.subtotalManoObra * CABOCO_CARGAS_SOCIALES_PCT,
  );
  const baseGeneral = costoDirecto + cargasSociales;
  const gastosGenerales = round2(baseGeneral * CABOCO_GASTOS_GENERALES_PCT);
  const utilidad = round2(
    (baseGeneral + gastosGenerales) * CABOCO_UTILIDAD_PCT,
  );
  const subtotalAntesImpuesto = baseGeneral + gastosGenerales + utilidad;
  const impuestos = round2(subtotalAntesImpuesto * CABOCO_IMPUESTO_IT_IVA_PCT);
  const precioUnitarioTotal = round2(subtotalAntesImpuesto + impuestos);

  return {
    costoDirecto,
    cargasSociales,
    gastosGenerales,
    utilidad,
    impuestos,
    precioUnitarioTotal,
  };
}

/** Consolida las cantidades totales requeridas de cada insumo para todo el presupuesto. */
export function calcularExplosionInsumos(
  partidas: PartidaExplosionInput[],
): InsumoExplosionOutput[] {
  const acumulado = new Map<string, InsumoExplosionOutput>();

  for (const partida of partidas) {
    if (partida.volumenNeto <= 0) {
      continue;
    }
    for (const comp of partida.composiciones) {
      const cantidad =
        partida.volumenNeto * comp.rendimiento * (1 + comp.factorMerma);
      const existente = acumulado.get(comp.insumoId);
      if (existente) {
        existente.cantidadTotal = round4(existente.cantidadTotal + cantidad);
        existente.montoEstimado = round2(
          existente.cantidadTotal * comp.precioBase,
        );
      } else {
        const cantRedondeada = round4(cantidad);
        acumulado.set(comp.insumoId, {
          insumoId: comp.insumoId,
          codigo: comp.codigo,
          descripcion: comp.descripcion,
          unidad: comp.unidad,
          cantidadTotal: cantRedondeada,
          montoEstimado: round2(cantRedondeada * comp.precioBase),
        });
      }
    }
  }

  return Array.from(acumulado.values());
}
