import { calcularMetricasEvm } from './evm.engine';

describe('EvmEngine', () => {
  it('calcula CPI, SPI y variaciones CV/SV correctamente', () => {
    const res = calcularMetricasEvm({ pv: 280000, ev: 252000, ac: 265000 });
    expect(res.spi).toBeCloseTo(0.9, 2);
    expect(res.cpi).toBeCloseTo(0.9509, 3);
    expect(res.cv).toBe(-13000);
    expect(res.sv).toBe(-28000);
    expect(res.estadoGeneral).toBe('ATENCION');
  });

  it('evita división por cero cuando PV o AC es 0 en etapa inicial', () => {
    const res = calcularMetricasEvm({ pv: 0, ev: 0, ac: 0 });
    expect(res.spi).toBe(1);
    expect(res.cpi).toBe(1);
    expect(res.estadoGeneral).toBe('SALUDABLE');
  });
});
