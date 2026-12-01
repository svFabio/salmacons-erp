import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { ManoDeObraComponent } from './mano-de-obra.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';

describe('ManoDeObraComponent', () => {
  it('marca fracciones tactiles 1.0 / 0.5 / 0 y guarda jornada', async () => {
    const registrarAsistencias = vi.fn(() => of([]));
    TestBed.configureTestingModule({
      imports: [ManoDeObraComponent],
      providers: [
        ToastService,
        {
          provide: AuthService,
          useValue: {
            getCurrentRole: () => 'CAPATAZ',
            selectedProyectoId$: new BehaviorSubject('p1'),
          },
        },
        { provide: OutboxService, useValue: { encolar: vi.fn() } },
        {
          provide: SalmateconsApiService,
          useValue: {
            listarTrabajadores: () =>
              of([
                {
                  id: 't1',
                  ci: '123',
                  nombreCompleto: 'Juan Albañil',
                  categoria: '1ra',
                  jornalDiario: 160,
                  activo: true,
                },
              ]),
            listarContratosDestajo: () => of([]),
            listarVersionesPresupuesto: () => of([]),
            registrarAsistencias,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(ManoDeObraComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    cmp.marcarFraccion('t1', 0.5);
    await cmp.guardarAsistenciaDia();
    expect(registrarAsistencias).toHaveBeenCalledTimes(1);
    expect(cmp.asistencias['t1']).toBe(0.5);
  });
});
