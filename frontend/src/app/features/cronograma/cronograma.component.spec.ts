import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { CronogramaComponent } from './cronograma.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

describe('CronogramaComponent', () => {
  it('recalcula ruta critica al ajustar cuadrilla y aplica preset fraguado 48h', () => {
    const ajustarCuadrilla = vi.fn(() =>
      of({
        duracionTotal: 4,
        actividades: [
          {
            id: 'a1',
            proyectoId: 'p1',
            nombre: 'Excavación',
            obrerosAsignados: 4,
            duracionDias: 4,
            es: 0,
            ef: 4,
            ls: 0,
            lf: 4,
            holgura: 0,
            esCritica: true,
          },
        ],
        precedencias: [],
      }),
    );

    TestBed.configureTestingModule({
      imports: [CronogramaComponent],
      providers: [
        ToastService,
        { provide: AuthService, useValue: { selectedProyectoId$: new BehaviorSubject('p1') } },
        {
          provide: SalmateconsApiService,
          useValue: {
            obtenerCronograma: () =>
              of({
                duracionTotal: 8,
                actividades: [
                  {
                    id: 'a1',
                    proyectoId: 'p1',
                    nombre: 'Excavación',
                    obrerosAsignados: 2,
                    duracionDias: 8,
                    es: 0,
                    ef: 8,
                    ls: 0,
                    lf: 8,
                    holgura: 0,
                    esCritica: true,
                  },
                ],
                precedencias: [],
              }),
            ajustarCuadrilla,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(CronogramaComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    cmp.cambiarCuadrilla(cmp.cronograma.actividades[0], 1);
    expect(ajustarCuadrilla).toHaveBeenCalledWith('a1', 3);
    expect(cmp.cronograma.duracionTotal).toBe(4);

    cmp.aplicarFraguado48h();
    expect(cmp.precedenciaForm.getRawValue().lagDias).toBe(2);
  });
});
