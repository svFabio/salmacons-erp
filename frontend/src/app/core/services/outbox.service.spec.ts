import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { OutboxService } from './outbox.service';
import { environment } from '../../../environments/environment';

describe('OutboxService', () => {
  let service: OutboxService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), OutboxService],
    });
    service = TestBed.inject(OutboxService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('encola operaciones offline y procesa sincronización FIFO marcando conflictos', async () => {
    await service.encolar('ASISTENCIA_JORNAL', '12 obreros Arbieto', { proyectoId: 'p-1' }, 'uuid-1');
    await service.encolar('MOVIMIENTO_ALMACEN', 'Vale 15 bls', { proyectoId: 'p-1' }, 'uuid-2');

    const promise = service.sincronizarPendientes();
    const req = httpMock.expectOne(`${environment.apiUrl}/sync/outbox`);
    expect(req.request.method).toBe('POST');
    req.flush([
      { clientUuid: 'uuid-1', estado: 'SINCRONIZADO' },
      { clientUuid: 'uuid-2', estado: 'CONFLICTO', detalle: 'Stock insuficiente' },
    ]);

    const res = await promise;
    expect(res.sincronizados).toBe(1);
    expect(res.conflictos).toBe(1);
  });
});
