import {
  calcularDuracionPorCuadrilla,
  calcularDuracionProporcionalObreros,
  calcularRutaCriticaCpm,
} from './cpm.engine';

describe('CpmEngine', () => {
  it('calcula duración dinámica en función de volumen, rendimiento y cantidad de obreros', () => {
    expect(calcularDuracionPorCuadrilla(180, 6, 2)).toBe(15);
    expect(calcularDuracionPorCuadrilla(180, 6, 4)).toBe(8);
    expect(calcularDuracionProporcionalObreros(10, 2, 4)).toBe(5);
    expect(calcularDuracionProporcionalObreros(1, 1, 10)).toBe(1);
  });

  it('calcula pasadas adelante/atrás, holguras, lag de curado y ruta crítica', () => {
    const resultado = calcularRutaCriticaCpm(
      [
        { id: 'A01', duracionDias: 8 },
        { id: 'A02', duracionDias: 8 },
        { id: 'A03', duracionDias: 4 },
        { id: 'A05', duracionDias: 6 },
        { id: 'A06', duracionDias: 8 },
      ],
      [
        { predecesoraId: 'A01', sucesoraId: 'A02', tipo: 'FS', lagDias: 0 },
        { predecesoraId: 'A02', sucesoraId: 'A03', tipo: 'FS', lagDias: 0 },
        { predecesoraId: 'A02', sucesoraId: 'A05', tipo: 'FS', lagDias: 0 },
        { predecesoraId: 'A03', sucesoraId: 'A06', tipo: 'FS', lagDias: 0 },
        { predecesoraId: 'A05', sucesoraId: 'A06', tipo: 'FS', lagDias: 2 },
      ],
    );
    expect(resultado.duracionTotal).toBe(32);
    const a03 = resultado.actividades.find((a) => a.id === 'A03');
    const a05 = resultado.actividades.find((a) => a.id === 'A05');
    expect(a03?.holgura).toBe(4);
    expect(a03?.esCritica).toBe(false);
    expect(a05?.holgura).toBe(0);
    expect(a05?.esCritica).toBe(true);
  });

  it('detecta ciclos en el grafo AON y lanza error', () => {
    expect(() =>
      calcularRutaCriticaCpm(
        [
          { id: 'A', duracionDias: 3 },
          { id: 'B', duracionDias: 4 },
        ],
        [
          { predecesoraId: 'A', sucesoraId: 'B', tipo: 'FS', lagDias: 0 },
          { predecesoraId: 'B', sucesoraId: 'A', tipo: 'FS', lagDias: 0 },
        ],
      ),
    ).toThrow();
  });
});
