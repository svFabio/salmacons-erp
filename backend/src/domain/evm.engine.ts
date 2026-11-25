export const UMBRAL_EVM_CRITICO = 0.85;
export const UMBRAL_EVM_ATENCION = 1;

export interface EvmInput {
  pv: number;
  ev: number;
  ac: number;
}

export interface EvmOutput {
  pv: number;
  ev: number;
  ac: number;
  cv: number;
  sv: number;
  cpi: number;
  spi: number;
  estadoGeneral: 'SALUDABLE' | 'ATENCION' | 'CRITICO';
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Calcula los indicadores de Valor Ganado (EVM) protegiendo divisiones por cero iniciales. */
export function calcularMetricasEvm(input: EvmInput): EvmOutput {
  const cv = round2(input.ev - input.ac);
  const sv = round2(input.ev - input.pv);
  const cpi = input.ac > 0 ? round4(input.ev / input.ac) : 1;
  const spi = input.pv > 0 ? round4(input.ev / input.pv) : 1;

  let estadoGeneral: EvmOutput['estadoGeneral'] = 'SALUDABLE';
  if (cpi < UMBRAL_EVM_CRITICO || spi < UMBRAL_EVM_CRITICO) {
    estadoGeneral = 'CRITICO';
  } else if (cpi < UMBRAL_EVM_ATENCION || spi < UMBRAL_EVM_ATENCION) {
    estadoGeneral = 'ATENCION';
  }

  return {
    pv: round2(input.pv),
    ev: round2(input.ev),
    ac: round2(input.ac),
    cv,
    sv,
    cpi,
    spi,
    estadoGeneral,
  };
}
