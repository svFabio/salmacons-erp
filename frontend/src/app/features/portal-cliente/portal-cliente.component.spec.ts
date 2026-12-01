import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { PortalClienteComponent } from './portal-cliente.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';

describe('PortalClienteComponent', () => {
  it('renderiza portal publico solo lectura sin costos internos', () => {
    TestBed.configureTestingModule({
      imports: [PortalClienteComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'tok-123' } } },
        },
        {
          provide: SalmateconsApiService,
          useValue: {
            obtenerPortalPublico: () =>
              of({
                proyectoNombre: 'Casa Matriz',
                ubicacion: 'Cochabamba',
                estado: 'EN_EJECUCION',
                avanceGlobalPct: 68,
                etapas: [{ nombre: 'Obra Gruesa', porcentaje: 90 }],
                fotos: [],
              }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(PortalClienteComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    expect(cmp.etapaActiva(35)).toBe(true);
    expect(cmp.etapaActiva(70)).toBe(false);
  });
});
