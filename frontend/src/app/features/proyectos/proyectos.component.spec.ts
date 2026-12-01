import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';
import { ProyectosComponent } from './proyectos.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

describe('ProyectosComponent', () => {
  it('filtra obras por estado y permite seleccionar obra activa', () => {
    const setSelectedProyecto = vi.fn();
    TestBed.configureTestingModule({
      imports: [ProyectosComponent],
      providers: [
        provideRouter([]),
        ToastService,
        {
          provide: AuthService,
          useValue: {
            getCurrentRole: () => 'GERENTE',
            selectedProyectoId$: { value: '' },
            setSelectedProyecto,
          },
        },
        {
          provide: SalmateconsApiService,
          useValue: {
            listarProyectos: () =>
              of([
                {
                  id: 'p1',
                  clienteId: 'c1',
                  nombre: 'Obra Norte',
                  ubicacion: 'Av. Banzer',
                  fechaInicio: '2026-01-01',
                  plazoDias: 90,
                  estado: 'EN_EJECUCION',
                  clienteNombre: 'Cliente A',
                  presupuestoVigente: 150000,
                },
                {
                  id: 'p2',
                  clienteId: 'c1',
                  nombre: 'Obra Sur',
                  ubicacion: 'Calle 10',
                  fechaInicio: '2026-01-01',
                  plazoDias: 60,
                  estado: 'ENTREGADA',
                  clienteNombre: 'Cliente A',
                  presupuestoVigente: 80000,
                },
              ]),
            listarClientes: () => of([]),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(ProyectosComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;
    expect(cmp.proyectos).toHaveLength(2);
    cmp.filtroEstado = 'ENTREGADA';
    expect(cmp.filteredProyectos.map((p) => p.id)).toEqual(['p2']);
    expect(setSelectedProyecto).toHaveBeenCalledWith('p1');
  });
});
