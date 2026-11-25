import { AppError } from '../common/errors/app.error';

export const BARRA_COMERCIAL_M = 12;
const BARRA_COMERCIAL_CM = 1200;

export interface RequerimientoCorteAcero {
  diametroMm: number;
  longitudPiezaM: number;
  cantidadPiezas: number;
}

export interface PatronBarraAcero {
  cortes: number[];
  despunteM: number;
  repeticiones: number;
}

export interface ResultadoCorteDiametro {
  diametroMm: number;
  barrasRequeridas: number;
  longitudUtilM: number;
  despunteTotalM: number;
  mermaPct: number;
  patrones: PatronBarraAcero[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Selecciona el subconjunto de piezas restantes que maximiza el aprovechamiento
 * de una barra de 1200 cm mediante programación dinámica 0/1.
 */
function elegirMejorLlenadoCm(piezasCm: number[]): {
  elegidasIdx: number[];
  sumaCm: number;
} {
  const dp = new Int32Array(BARRA_COMERCIAL_CM + 1).fill(-1);
  const prevCap = new Int32Array(BARRA_COMERCIAL_CM + 1).fill(-1);
  const prevIdx = new Int32Array(BARRA_COMERCIAL_CM + 1).fill(-1);
  dp[0] = 0;

  for (let i = 0; i < piezasCm.length; i += 1) {
    const w = piezasCm[i];
    for (let c = BARRA_COMERCIAL_CM; c >= w; c -= 1) {
      if (dp[c - w] !== -1 && dp[c] === -1) {
        dp[c] = i;
        prevCap[c] = c - w;
        prevIdx[c] = i;
      }
    }
  }

  let mejorSuma = 0;
  for (let c = BARRA_COMERCIAL_CM; c >= 0; c -= 1) {
    if (dp[c] !== -1) {
      mejorSuma = c;
      break;
    }
  }

  const elegidasIdx: number[] = [];
  let cursor = mejorSuma;
  while (cursor > 0 && prevIdx[cursor] !== -1) {
    elegidasIdx.push(prevIdx[cursor]);
    cursor = prevCap[cursor];
  }

  return { elegidasIdx, sumaCm: mejorSuma };
}

/**
 * Optimiza cortes de acero estructural sobre barras comerciales de 12 m
 * maximizando el llenado de cada barra mediante programación dinámica por diámetro.
 */
export function optimizarCortesAcero(
  requerimientos: RequerimientoCorteAcero[],
): ResultadoCorteDiametro[] {
  const porDiametro = new Map<number, number[]>();

  for (const req of requerimientos) {
    if (req.longitudPiezaM <= 0 || req.longitudPiezaM > BARRA_COMERCIAL_M) {
      throw new AppError(
        `La longitud por pieza (${req.longitudPiezaM} m) debe estar entre 0 y ${BARRA_COMERCIAL_M} m`,
        400,
        'ACERO_LONGITUD_INVALIDA',
      );
    }
    if (req.cantidadPiezas <= 0) {
      throw new AppError(
        'La cantidad de piezas debe ser mayor a cero',
        400,
        'ACERO_CANTIDAD_INVALIDA',
      );
    }
    const lista = porDiametro.get(req.diametroMm) ?? [];
    for (let i = 0; i < req.cantidadPiezas; i += 1) {
      lista.push(Math.round(req.longitudPiezaM * 100));
    }
    porDiametro.set(req.diametroMm, lista);
  }

  const resultados: ResultadoCorteDiametro[] = [];

  for (const [diametroMm, piezasCmRaw] of porDiametro.entries()) {
    const restantes = [...piezasCmRaw].sort((a, b) => b - a);
    const barras: { cortes: number[]; restante: number }[] = [];

    while (restantes.length > 0) {
      const { elegidasIdx, sumaCm } = elegirMejorLlenadoCm(restantes);
      const usadasSet = new Set(elegidasIdx);
      const cortes = elegidasIdx
        .map((idx) => round2(restantes[idx] / 100))
        .sort((a, b) => b - a);

      barras.push({
        cortes,
        restante: round2((BARRA_COMERCIAL_CM - sumaCm) / 100),
      });

      const nuevasRestantes: number[] = [];
      for (let i = 0; i < restantes.length; i += 1) {
        if (!usadasSet.has(i)) {
          nuevasRestantes.push(restantes[i]);
        }
      }
      restantes.splice(0, restantes.length, ...nuevasRestantes);
    }

    const patronesMap = new Map<string, PatronBarraAcero>();
    for (const barra of barras) {
      const key = barra.cortes.join('+');
      const patron = patronesMap.get(key);
      if (patron) {
        patron.repeticiones += 1;
      } else {
        patronesMap.set(key, {
          cortes: barra.cortes,
          despunteM: barra.restante,
          repeticiones: 1,
        });
      }
    }

    const barrasRequeridas = barras.length;
    const longitudTotalComprada = barrasRequeridas * BARRA_COMERCIAL_M;
    const longitudUtilM = round2(
      piezasCmRaw.reduce((acc, cm) => acc + cm, 0) / 100,
    );
    const despunteTotalM = round2(longitudTotalComprada - longitudUtilM);
    const mermaPct =
      longitudTotalComprada > 0
        ? round2((despunteTotalM / longitudTotalComprada) * 100)
        : 0;

    resultados.push({
      diametroMm,
      barrasRequeridas,
      longitudUtilM,
      despunteTotalM,
      mermaPct,
      patrones: Array.from(patronesMap.values()),
    });
  }

  return resultados;
}
