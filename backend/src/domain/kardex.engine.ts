import { AppError } from '../common/errors/app.error';

export const UMBRAL_DESVIO_ALERTA_PCT = 5;
export const UMBRAL_DESVIO_CRITICO_PCT = 10;

export type TipoMovimientoKardex =
  'INGRESO' | 'EGRESO' | 'MERMA' | 'DEVOLUCION' | 'REMANENTE';

export interface MovimientoKardexInput {
  saldoActual: number;
  cppActual: number;
  tipo: TipoMovimientoKardex;
  cantidad: number;
  costoUnitario: number;
}

export interface MovimientoKardexResult {
  nuevoSaldo: number;
  nuevoCpp: number;
  costoAplicado: number;
}

export interface DesvioConsumoResult {
  desvioCantidad: number;
  desvioPct: number;
  estado: 'NORMAL' | 'ALERTA' | 'EXCESO_CRITICO';
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Evalúa un movimiento de inventario recalculando el Costo Promedio Ponderado (CPP). */
export function calcularMovimientoKardex(
  input: MovimientoKardexInput,
): MovimientoKardexResult {
  if (input.cantidad <= 0) {
    throw new AppError(
      'La cantidad del movimiento debe ser mayor a cero',
      400,
      'KARDEX_CANTIDAD_INVALIDA',
    );
  }

  const esEntrada =
    input.tipo === 'INGRESO' ||
    input.tipo === 'DEVOLUCION' ||
    input.tipo === 'REMANENTE';

  if (esEntrada) {
    if (input.costoUnitario < 0) {
      throw new AppError(
        'El costo unitario no puede ser negativo',
        400,
        'KARDEX_COSTO_INVALIDO',
      );
    }
    const nuevoSaldo = round4(input.saldoActual + input.cantidad);
    const valorTotal =
      input.saldoActual * input.cppActual +
      input.cantidad * input.costoUnitario;
    const nuevoCpp =
      nuevoSaldo > 0
        ? round4(valorTotal / nuevoSaldo)
        : round4(input.costoUnitario);
    return { nuevoSaldo, nuevoCpp, costoAplicado: round4(input.costoUnitario) };
  }

  if (input.saldoActual < input.cantidad) {
    throw new AppError(
      `Stock insuficiente en Kardex (disponible: ${input.saldoActual}, solicitado: ${input.cantidad})`,
      400,
      'KARDEX_STOCK_INSUFICIENTE',
    );
  }

  return {
    nuevoSaldo: round4(input.saldoActual - input.cantidad),
    nuevoCpp: round4(input.cppActual),
    costoAplicado: round4(input.cppActual),
  };
}

/** Determina si el saldo físico alcanzó el umbral mínimo de Punto de Reorden (ROP). */
export function evaluarAlertaRop(
  saldoActual: number,
  stockMinimo: number,
): boolean {
  return saldoActual <= stockMinimo;
}

/** Evalúa el desvío entre el consumo teórico APU y el consumo real registrado por vales. */
export function calcularDesvioConsumo(
  teoricoApu: number,
  realVales: number,
): DesvioConsumoResult {
  const desvioCantidad = round4(realVales - teoricoApu);
  if (teoricoApu <= 0) {
    return {
      desvioCantidad,
      desvioPct: realVales > 0 ? 100 : 0,
      estado: realVales > 0 ? 'EXCESO_CRITICO' : 'NORMAL',
    };
  }
  const desvioPct = round2((desvioCantidad / teoricoApu) * 100);
  if (desvioPct > UMBRAL_DESVIO_CRITICO_PCT) {
    return { desvioCantidad, desvioPct, estado: 'EXCESO_CRITICO' };
  }
  if (desvioPct > UMBRAL_DESVIO_ALERTA_PCT) {
    return { desvioCantidad, desvioPct, estado: 'ALERTA' };
  }
  return { desvioCantidad, desvioPct, estado: 'NORMAL' };
}
