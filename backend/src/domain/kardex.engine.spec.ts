import {
  calcularMovimientoKardex,
  evaluarAlertaRop,
  calcularDesvioConsumo,
} from './kardex.engine';

describe('KardexEngine', () => {
  it('recalcula el Costo Promedio Ponderado (CPP) ante un ingreso', () => {
    const res = calcularMovimientoKardex({
      saldoActual: 45,
      cppActual: 49.2,
      tipo: 'INGRESO',
      cantidad: 200,
      costoUnitario: 48.5,
    });
    expect(res.nuevoSaldo).toBe(245);
    expect(res.nuevoCpp).toBeCloseTo(48.6286, 3);
  });

  it('rechaza un egreso cuando la cantidad supera el saldo disponible', () => {
    expect(() =>
      calcularMovimientoKardex({
        saldoActual: 10,
        cppActual: 48.5,
        tipo: 'EGRESO',
        cantidad: 15,
        costoUnitario: 48.5,
      }),
    ).toThrow();
  });

  it('detecta alerta de Punto de Reorden (ROP) y exceso de consumo vs APU', () => {
    expect(evaluarAlertaRop(45, 100)).toBe(true);
    expect(evaluarAlertaRop(120, 100)).toBe(false);

    const desvio = calcularDesvioConsumo(800, 918);
    expect(desvio.desvioPct).toBeCloseTo(14.75, 2);
    expect(desvio.estado).toBe('EXCESO_CRITICO');
  });
});
