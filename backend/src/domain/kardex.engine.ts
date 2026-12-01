import { Prisma } from '@prisma/client';
import { AppError } from '../common/errors/app.error';

export const UMBRAL_DESVIO_ALERTA_PCT = 5;
export const UMBRAL_DESVIO_CRITICO_PCT = 10;
const ESCALA_KARDEX_DECIMAL = 4;
const ESCALA_PORCENTAJE = 2;
const CIEN_PORCIENTO = 100;

export type TipoMovimientoKardex =
  'INGRESO' | 'EGRESO' | 'MERMA' | 'DEVOLUCION' | 'REMANENTE';

export interface MovimientoKardexInput {
  saldoActual: number | Prisma.Decimal;
  cppActual: number | Prisma.Decimal;
  tipo: TipoMovimientoKardex;
  cantidad: number | Prisma.Decimal;
  costoUnitario: number | Prisma.Decimal;
}

export interface MovimientoKardexResult {
  nuevoSaldo: number;
  nuevoCpp: number;
  costoAplicado: number;
  nuevoSaldoDec: Prisma.Decimal;
  nuevoCppDec: Prisma.Decimal;
  costoAplicadoDec: Prisma.Decimal;
}

export interface DesvioConsumoResult {
  desvioCantidad: number;
  desvioPct: number;
  estado: 'NORMAL' | 'ALERTA' | 'EXCESO_CRITICO';
}

/** Evalúa un movimiento de inventario recalculando el Costo Promedio Ponderado (CPP) en precisión Decimal. */
export function calcularMovimientoKardex(
  input: MovimientoKardexInput,
): MovimientoKardexResult {
  const saldoActual = new Prisma.Decimal(input.saldoActual);
  const cppActual = new Prisma.Decimal(input.cppActual);
  const cantidad = new Prisma.Decimal(input.cantidad);
  const costoUnitario = new Prisma.Decimal(input.costoUnitario);

  if (cantidad.lte(0)) {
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
    if (costoUnitario.lt(0)) {
      throw new AppError(
        'El costo unitario no puede ser negativo',
        400,
        'KARDEX_COSTO_INVALIDO',
      );
    }
    const nuevoSaldoDec = saldoActual
      .plus(cantidad)
      .toDecimalPlaces(ESCALA_KARDEX_DECIMAL);
    const valorTotal = saldoActual
      .mul(cppActual)
      .plus(cantidad.mul(costoUnitario));
    const costoAplicadoDec = costoUnitario.toDecimalPlaces(
      ESCALA_KARDEX_DECIMAL,
    );
    const nuevoCppDec = nuevoSaldoDec.gt(0)
      ? valorTotal.div(nuevoSaldoDec).toDecimalPlaces(ESCALA_KARDEX_DECIMAL)
      : costoAplicadoDec;
    return {
      nuevoSaldo: nuevoSaldoDec.toNumber(),
      nuevoCpp: nuevoCppDec.toNumber(),
      costoAplicado: costoAplicadoDec.toNumber(),
      nuevoSaldoDec,
      nuevoCppDec,
      costoAplicadoDec,
    };
  }

  if (saldoActual.lt(cantidad)) {
    throw new AppError(
      `Stock insuficiente en Kardex (disponible: ${saldoActual.toFixed(2)}, solicitado: ${cantidad.toFixed(2)})`,
      400,
      'KARDEX_STOCK_INSUFICIENTE',
    );
  }

  const nuevoSaldoDec = saldoActual
    .minus(cantidad)
    .toDecimalPlaces(ESCALA_KARDEX_DECIMAL);
  const cppRedondeado = cppActual.toDecimalPlaces(ESCALA_KARDEX_DECIMAL);
  return {
    nuevoSaldo: nuevoSaldoDec.toNumber(),
    nuevoCpp: cppRedondeado.toNumber(),
    costoAplicado: cppRedondeado.toNumber(),
    nuevoSaldoDec,
    nuevoCppDec: cppRedondeado,
    costoAplicadoDec: cppRedondeado,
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
  teoricoApu: number | Prisma.Decimal,
  realVales: number | Prisma.Decimal,
): DesvioConsumoResult {
  const teoricoDec = new Prisma.Decimal(teoricoApu);
  const realDec = new Prisma.Decimal(realVales);
  const desvioDec = realDec
    .minus(teoricoDec)
    .toDecimalPlaces(ESCALA_KARDEX_DECIMAL);
  const desvioCantidad = desvioDec.toNumber();

  if (teoricoDec.lte(0)) {
    const hayExceso = realDec.gt(0);
    return {
      desvioCantidad,
      desvioPct: hayExceso ? CIEN_PORCIENTO : 0,
      estado: hayExceso ? 'EXCESO_CRITICO' : 'NORMAL',
    };
  }

  const desvioPct = desvioDec
    .div(teoricoDec)
    .mul(CIEN_PORCIENTO)
    .toDecimalPlaces(ESCALA_PORCENTAJE)
    .toNumber();
  if (desvioPct > UMBRAL_DESVIO_CRITICO_PCT) {
    return { desvioCantidad, desvioPct, estado: 'EXCESO_CRITICO' };
  }
  if (desvioPct > UMBRAL_DESVIO_ALERTA_PCT) {
    return { desvioCantidad, desvioPct, estado: 'ALERTA' };
  }
  return { desvioCantidad, desvioPct, estado: 'NORMAL' };
}
