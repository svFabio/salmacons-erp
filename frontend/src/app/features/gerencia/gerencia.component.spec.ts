import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';
import { GerenciaComponent } from './gerencia.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { ToastService } from '../../core/services/toast.service';

describe('GerenciaComponent', () => {
  it('carga panel multi-proyecto EVM y genera enlace de portal cliente', () => {
    const generarEnlaceCliente = vi.fn(() => of({ token: 'tok-abc', expiraEn: null }));

    TestBed.configureTestingModule({
      imports: [GerenciaComponent],
      providers: [
        provideRouter([]),
        ToastService,
        {
          provide: SalmateconsApiService,
          useValue: {
            panelMultiProyecto: () =>
              of([
                {
                  id: 'p1',
                  nombre: 'Edificio Norte',
                  estado: 'EN_EJECUCION',
                  alertasRop: 2,
                  contratosEnRojo: 1,
                  evm: {
                    pv: 100000,
                    ev: 95000,
                    ac: 90000,
                    cv: 5000,
                    sv: -5000,
                    cpi: 1.05,
                    spi: 0.95,
                    estadoGeneral: 'ATENCION',
                  },
                },
              ]),
            generarEnlaceCliente,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(GerenciaComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    expect(cmp.totalRopAlertas).toBe(2);
    expect(cmp.selectedObra?.id).toBe('p1');
    cmp.generarEnlace();
    expect(generarEnlaceCliente).toHaveBeenCalledWith('p1', 30);
    expect(cmp.tokenGenerado).toBe('tok-abc');
  });
});
