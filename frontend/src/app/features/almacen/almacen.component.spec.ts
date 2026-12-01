import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { AlmacenComponent } from './almacen.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';

describe('AlmacenComponent', () => {
  it('calcula preview CPP en tiempo real y alerta ROP', () => {
    TestBed.configureTestingModule({
      imports: [AlmacenComponent],
      providers: [
        ToastService,
        { provide: AuthService, useValue: { selectedProyectoId$: new BehaviorSubject('p1') } },
        { provide: OutboxService, useValue: { encolar: vi.fn() } },
        {
          provide: SalmateconsApiService,
          useValue: {
            listarInsumos: () =>
              of([
                {
                  id: 'm1',
                  codigo: 'CEM',
                  descripcion: 'Cemento',
                  tipo: 'MATERIAL',
                  unidad: 'BLS',
                  precioBase: 60,
                  stockMinimo: 20,
                  activo: true,
                },
              ]),
            obtenerKardex: () =>
              of([
                {
                  kardexId: 'k1',
                  insumoId: 'm1',
                  codigo: 'CEM',
                  descripcion: 'Cemento',
                  unidad: 'BLS',
                  saldoCantidad: 10,
                  cppActual: 60,
                  valorTotal: 600,
                  stockMinimo: 20,
                  alertaRop: true,
                },
              ]),
            compararPlanificadoVsReal: () => of([]),
            listarVersionesPresupuesto: () => of([]),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AlmacenComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    expect(cmp.alertasRopCount).toBe(1);
    cmp.movForm.patchValue({ tipo: 'INGRESO', insumoId: 'm1', cantidad: 10, costoUnitario: 80 });
    expect(cmp.previewNuevoCpp).toBe(70);
  });
});
