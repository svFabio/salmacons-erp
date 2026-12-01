import { AppError } from '../common/errors/app.error';
import { calcularComputosMetricos } from './computos.engine';

describe('computos.engine', () => {
  it('calcula superficie/volumen neto descontando vanos', () => {
    const neto = calcularComputosMetricos(false, [
      {
        elemento: 'Muro Ladrillo 6H',
        veces: 2,
        largo: 5,
        altoOAncho: 3,
        vanos: 4.5,
      },
    ]);
    expect(neto).toBe(25.5);
  });

  it('rechaza cimiento corrido por debajo de 0.40 x 0.60 m y vanos mayores al bruto', () => {
    expect(() =>
      calcularComputosMetricos(true, [
        {
          elemento: 'Cimiento',
          veces: 1,
          largo: 10,
          altoOAncho: 0.35,
          profundidad: 0.6,
          vanos: 0,
        },
      ]),
    ).toThrow(AppError);

    expect(() =>
      calcularComputosMetricos(false, [
        {
          elemento: 'Muro',
          veces: 1,
          largo: 2,
          altoOAncho: 2,
          vanos: 5,
        },
      ]),
    ).toThrow(AppError);
  });
});
