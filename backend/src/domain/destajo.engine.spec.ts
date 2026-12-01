import { evaluarCertificacionDestajo } from './destajo.engine';

describe('DestajoEngine', () => {
  it('evalúa semáforo VERDE cuando ritmo >= 90% y retiene 5% de garantía', () => {
    const res = evaluarCertificacionDestajo({
      cantidadContratada: 320,
      acumuladoPrevio: 100,
      medicionActual: 50,
      precioPactado: 28,
      pctGarantia: 5,
      diasTranscurridos: 10,
      plazoTotalDias: 20,
    });
    // Esperado al 50% plazo = 160 m2; real = 150 m2 -> ritmo = 93.75% >= 90%
    expect(res.semaforo).toBe('VERDE');
    expect(res.pagoBloqueado).toBe(false);
    expect(res.montoBrutoTramo).toBeCloseTo(1400, 2);
    expect(res.montoRetenidoGarantia).toBeCloseTo(70, 2);
  });

  it('evalúa semáforo ROJO y bloquea desembolso cuando ritmo < 75%', () => {
    const res = evaluarCertificacionDestajo({
      cantidadContratada: 320,
      acumuladoPrevio: 120,
      medicionActual: 10,
      precioPactado: 28,
      pctGarantia: 5,
      diasTranscurridos: 12,
      plazoTotalDias: 20,
    });
    // Esperado = 192 m2; real = 130 m2 -> 67.7% < 75%
    expect(res.semaforo).toBe('ROJO');
    expect(res.pagoBloqueado).toBe(true);
  });

  it('rechaza medición si excede el volumen total contratado', () => {
    expect(() =>
      evaluarCertificacionDestajo({
        cantidadContratada: 100,
        acumuladoPrevio: 90,
        medicionActual: 15,
        precioPactado: 20,
        pctGarantia: 5,
        diasTranscurridos: 5,
        plazoTotalDias: 10,
      }),
    ).toThrow();
  });
});
