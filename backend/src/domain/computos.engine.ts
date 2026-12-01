import { AppError } from '../common/errors/app.error';

export const CIMIENTO_ANCHO_MIN_M = 0.4;
export const CIMIENTO_PROF_MIN_M = 0.6;
export const FACTOR_PRECISION_VOLUMEN = 10_000;

export interface FilaComputoInput {
  elemento: string;
  veces: number;
  largo: number;
  altoOAncho: number;
  profundidad?: number;
  vanos: number;
}

/**
 * Calcula el volumen o superficie neta acumulada de cómputos métricos
 * validando dimensiones mínimas de cimiento corrido y deducción de vanos.
 */
export function calcularComputosMetricos(
  esCimientoCorrido: boolean,
  filas: FilaComputoInput[],
): number {
  let volumenTotal = 0;

  for (const fila of filas) {
    if (esCimientoCorrido) {
      const prof = fila.profundidad ?? 0;
      if (
        fila.altoOAncho < CIMIENTO_ANCHO_MIN_M ||
        prof < CIMIENTO_PROF_MIN_M
      ) {
        throw new AppError(
          'Dimensión inferior al mínimo constructivo de cimiento corrido (ancho >= 0.40 m y prof >= 0.60 m)',
          400,
          'CIMIENTO_DIMENSION_INVALIDA',
        );
      }
    }

    const bruto =
      fila.veces * fila.largo * fila.altoOAncho * (fila.profundidad ?? 1);
    if (fila.vanos > bruto) {
      throw new AppError(
        'La deducción de vanos no puede superar el área o volumen bruto',
        400,
        'VANOS_EXCEDE_BRUTO',
      );
    }

    volumenTotal += bruto - fila.vanos;
  }

  return (
    Math.round(volumenTotal * FACTOR_PRECISION_VOLUMEN) /
    FACTOR_PRECISION_VOLUMEN
  );
}
