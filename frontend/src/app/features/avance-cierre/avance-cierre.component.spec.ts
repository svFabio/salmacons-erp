import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { AvanceCierreComponent } from './avance-cierre.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';

describe('AvanceCierreComponent', () => {
  it('emite certificado de avance y liquidacion final', () => {
    const emitirCertificado = vi.fn(() =>
      of({
        id: 'c1',
        proyectoId: 'p1',
        numeroCertificado: 1,
        fechaCorte: '2026-02-01',
        montoPeriodo: 45000,
        porcentajeAcumulado: 35.5,
      }),
    );

    TestBed.configureTestingModule({
      imports: [AvanceCierreComponent],
      providers: [
        ToastService,
        {
          provide: AuthService,
          useValue: {
            getCurrentRole: () => 'GERENTE',
            selectedProyectoId$: new BehaviorSubject('p1'),
          },
        },
        { provide: OutboxService, useValue: { encolar: vi.fn() } },
        {
          provide: SalmateconsApiService,
          useValue: {
            listarVersionesPresupuesto: () => of([]),
            emitirCertificado,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AvanceCierreComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    cmp.emitirCertificado();
    expect(emitirCertificado).toHaveBeenCalledTimes(1);
    expect(cmp.certificado?.porcentajeAcumulado).toBe(35.5);
  });
});
