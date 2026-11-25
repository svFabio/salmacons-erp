import {
  calcularLineaApu,
  calcularCascadaCaboco,
  calcularExplosionInsumos,
  MAX_MERMA_APU,
} from './apu.engine';

describe('ApuEngine', () => {
  it('calcula el subtotal de una línea APU aplicando rendimiento y factor de merma', () => {
    const subtotal = calcularLineaApu({
      rendimiento: 28,
      factorMerma: 0.05,
      precioUnitario: 0.95,
    });
    expect(subtotal).toBeCloseTo(27.93, 2);
  });

  it('rechaza factor de merma fuera de rango [0, 0.30]', () => {
    expect(() =>
      calcularLineaApu({
        rendimiento: 10,
        factorMerma: MAX_MERMA_APU + 0.01,
        precioUnitario: 5,
      }),
    ).toThrow();
  });

  it('calcula la cascada de costos CABOCO (directo, cargas sociales, gastos generales, utilidad e impuestos)', () => {
    const cascada = calcularCascadaCaboco({
      subtotalMateriales: 43.43,
      subtotalManoObra: 32.3,
      subtotalEquipos: 6.67,
    });
    expect(cascada.costoDirecto).toBeCloseTo(82.4, 2);
    expect(cascada.cargasSociales).toBeCloseTo(17.77, 2);
    expect(cascada.precioUnitarioTotal).toBeGreaterThan(82.4);
  });

  it('consolida la explosión de insumos multiplicando volumen neto por rendimiento con merma', () => {
    const explosion = calcularExplosionInsumos([
      {
        volumenNeto: 100,
        composiciones: [
          {
            insumoId: 'mat-1',
            codigo: 'MAT-001',
            descripcion: 'Cemento IP-30',
            unidad: 'bls',
            rendimiento: 0.22,
            factorMerma: 0.02,
            precioBase: 48.5,
          },
        ],
      },
      {
        volumenNeto: 50,
        composiciones: [
          {
            insumoId: 'mat-1',
            codigo: 'MAT-001',
            descripcion: 'Cemento IP-30',
            unidad: 'bls',
            rendimiento: 0.22,
            factorMerma: 0.02,
            precioBase: 48.5,
          },
        ],
      },
    ]);
    expect(explosion).toHaveLength(1);
    expect(explosion[0].cantidadTotal).toBeCloseTo(33.66, 2);
    expect(explosion[0].montoEstimado).toBeCloseTo(1632.51, 2);
  });
});
