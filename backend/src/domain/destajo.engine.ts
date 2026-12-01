import { AppError } from '../common/errors/app.error';

export const UMBRAL_SEMAFORO_VERDE = 0.9;
export const UMBRAL_SEMAFORO_AMARILLO = 0.75;
export const RETENCION_GARANTIA_DEFAULT_PCT = 5;
export const TOLERANCIA_SOBRE_EJECUCION = 1e-6;
export const MIN_FRACCION_TIEMPO = 0.01;

export type SemaforoDestajo = 'VERDE' | 'AMARILLO' | 'ROJO';

export interface CertificacionDestajoInput {
  cantidadContratada: number;
  acumuladoPrevio: number;
  medicionActual: number;
  precioPactado: number;
  pctGarantia: number;
  diasTranscurridos: number;
  plazoTotalDias: number;
}

export interface CertificacionDestajoResult {
  nuevoAcumulado: number;
  ritmoPct: number;
  semaforo: SemaforoDestajo;
  pagoBloqueado: boolean;
  montoBrutoTramo: number;
  montoRetenidoGarantia: number;
  montoNetoAutorizado: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Evalúa la certificación física de un contrato a destajo aplicando
 * el Semáforo de Desempeño y la retención del Fondo de Garantía.
 */
export function evaluarCertificacionDestajo(
  input: CertificacionDestajoInput,
): CertificacionDestajoResult {
  if (input.medicionActual <= 0) {
    throw new AppError(
      'El avance medido debe ser mayor a cero',
      400,
      'DESTAJO_MEDICION_INVALIDA',
    );
  }
  const nuevoAcumulado = input.acumuladoPrevio + input.medicionActual;
  if (nuevoAcumulado > input.cantidadContratada + TOLERANCIA_SOBRE_EJECUCION) {
    throw new AppError(
      'El avance acumulado excede el volumen total contratado',
      400,
      'DESTAJO_TOPE_EXCEDIDO',
    );
  }

  const fraccionTiempo =
    input.plazoTotalDias > 0
      ? Math.min(
          1,
          Math.max(
            MIN_FRACCION_TIEMPO,
            input.diasTranscurridos / input.plazoTotalDias,
          ),
        )
      : 1;
  const esperado = input.cantidadContratada * fraccionTiempo;
  const ratioRitmo = esperado > 0 ? nuevoAcumulado / esperado : 1;
  const ritmoPct = round2(ratioRitmo * 100);

  let semaforo: SemaforoDestajo = 'ROJO';
  if (ratioRitmo >= UMBRAL_SEMAFORO_VERDE) {
    semaforo = 'VERDE';
  } else if (ratioRitmo >= UMBRAL_SEMAFORO_AMARILLO) {
    semaforo = 'AMARILLO';
  }

  const pctGarantia = input.pctGarantia ?? RETENCION_GARANTIA_DEFAULT_PCT;
  const montoBrutoTramo = round2(input.medicionActual * input.precioPactado);
  const montoRetenidoGarantia = round2(montoBrutoTramo * (pctGarantia / 100));
  const pagoBloqueado = semaforo === 'ROJO';

  return {
    nuevoAcumulado: round2(nuevoAcumulado),
    ritmoPct,
    semaforo,
    pagoBloqueado,
    montoBrutoTramo,
    montoRetenidoGarantia,
    montoNetoAutorizado: pagoBloqueado
      ? 0
      : round2(montoBrutoTramo - montoRetenidoGarantia),
  };
}
