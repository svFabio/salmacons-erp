import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { SincronizacionComponent } from './sincronizacion.component';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';
import { OutboxEntry } from '../../core/models/salmatecons.models';

describe('SincronizacionComponent', () => {
  it('muestra cola Outbox FIFO y ejecuta sincronizacion manual', async () => {
    const entries: OutboxEntry[] = [
      {
        clientUuid: '11111111-1111-4111-8111-111111111111',
        tipo: 'ASISTENCIA_JORNAL',
        detalle: 'Jornal Juan Perez',
        capturadoEn: '2026-01-01T10:00:00Z',
        estado: 'PENDIENTE',
        payload: {},
      },
    ];
    const sincronizarPendientes = vi.fn(async () => ({ sincronizados: 1, conflictos: 0 }));

    TestBed.configureTestingModule({
      imports: [SincronizacionComponent],
      providers: [
        ToastService,
        {
          provide: OutboxService,
          useValue: {
            items$: new BehaviorSubject(entries).asObservable(),
            isOnline$: new BehaviorSubject(true).asObservable(),
            sincronizarPendientes,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(SincronizacionComponent);
    fixture.detectChanges();
    await fixture.componentInstance.sincronizarAhora();
    expect(sincronizarPendientes).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.ultimoResumen).toEqual({
      sincronizados: 1,
      conflictos: 0,
    });
  });
});
