import { optimizarCortesAcero, BARRA_COMERCIAL_M } from './acero.engine';

describe('AceroEngine', () => {
  it('optimiza cortes en barras comerciales de 12 metros reduciendo despuntes', () => {
    const res = optimizarCortesAcero([
      { diametroMm: 12, longitudPiezaM: 3.8, cantidadPiezas: 4 },
      { diametroMm: 12, longitudPiezaM: 2.1, cantidadPiezas: 4 },
    ]);
    expect(res).toHaveLength(1);
    // 2x 3.80 + 2x 2.10 = 11.80m per bar -> 2 bars total!
    expect(res[0].barrasRequeridas).toBe(2);
    expect(res[0].mermaPct).toBeLessThan(5);
    expect(res[0].patrones.length).toBeGreaterThanOrEqual(1);
  });

  it('lanza error si una pieza excede la barra comercial de 12 metros', () => {
    expect(() =>
      optimizarCortesAcero([
        {
          diametroMm: 12,
          longitudPiezaM: BARRA_COMERCIAL_M + 0.5,
          cantidadPiezas: 1,
        },
      ]),
    ).toThrow();
  });
});
