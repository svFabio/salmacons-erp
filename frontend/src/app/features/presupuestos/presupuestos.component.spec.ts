import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { PresupuestosComponent } from './presupuestos.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

describe('PresupuestosComponent', () => {
  it('calcula computos netos y despacha optimizador de acero 12m', () => {
    const optimizarCortesAcero = vi.fn(() =>
      of([
        {
          diametroMm: 12,
          barrasRequeridas: 2,
          longitudUtilM: 11.4,
          despunteTotalM: 0.6,
          mermaPct: 5,
          patrones: [{ cortes: [4.8, 4.8, 2.3], despunteM: 0.1, repeticiones: 2 }],
        },
      ]),
    );

    TestBed.configureTestingModule({
      imports: [PresupuestosComponent],
      providers: [
        ToastService,
        {
          provide: AuthService,
          useValue: { selectedProyectoId$: new BehaviorSubject('p1') },
        },
        {
          provide: SalmateconsApiService,
          useValue: {
            listarInsumos: () => of([]),
            listarVersionesPresupuesto: () =>
              of([
                {
                  id: 'v1',
                  proyectoId: 'p1',
                  numeroVersion: 1,
                  estado: 'BORRADOR',
                  montoTotal: 0,
                  rubros: [
                    {
                      id: 'r1',
                      versionId: 'v1',
                      codigo: '01',
                      nombre: 'Estructura',
                      orden: 1,
                      items: [
                        {
                          id: 'i1',
                          rubroId: 'r1',
                          codigo: '01.01',
                          descripcion: 'Acero D12',
                          unidad: 'kg',
                          volumenNeto: 100,
                          precioUnitario: 12,
                          rendimientoDiario: 50,
                          metadata: {
                            esCimientoCorrido: false,
                            filas: [
                              { elemento: 'Eje A-B', veces: 1, largo: 12, altoOAncho: 0.5, profundidad: 0.7, vanos: 0 },
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
              ]),
            explosionInsumos: () => of([]),
            listarOrdenesCambio: () => of([]),
            optimizarCortesAcero,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(PresupuestosComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;
    expect(cmp.totalComputosNeto).toBeCloseTo(4.2, 2);
    cmp.optimizarAcero();
    expect(optimizarCortesAcero).toHaveBeenCalledTimes(1);
    expect(cmp.resultadosCortes[0].barrasRequeridas).toBe(2);
  });
});
