import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { UsuariosComponent } from './usuarios.component';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { ToastService } from '../../core/services/toast.service';

describe('UsuariosComponent', () => {
  it('exige al menos una obra asignada para CAPATAZ o ALMACENERO', () => {
    const crearUsuario = vi.fn(() =>
      of({
        id: 'u1',
        email: 'cap@salma.bo',
        nombreCompleto: 'Capataz Obra',
        rol: 'CAPATAZ' as const,
        activo: true,
        proyectosAsignados: ['p1'],
      }),
    );

    TestBed.configureTestingModule({
      imports: [UsuariosComponent],
      providers: [
        ToastService,
        {
          provide: SalmateconsApiService,
          useValue: {
            listarUsuarios: () => of([]),
            listarProyectos: () =>
              of([
                {
                  id: 'p1',
                  clienteId: 'c1',
                  nombre: 'Obra Norte',
                  ubicacion: 'LPZ',
                  fechaInicio: '2026-01-01',
                  plazoDias: 100,
                  estado: 'EN_EJECUCION',
                  clienteNombre: 'C1',
                  presupuestoVigente: 1000,
                },
              ]),
            crearUsuario,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(UsuariosComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    cmp.form.setValue({
      nombreCompleto: 'Capataz Obra',
      email: 'cap@salma.bo',
      password: 'Password123',
      rol: 'CAPATAZ',
    });

    cmp.crearUsuario();
    expect(cmp.errorRls).toContain('al menos una obra');
    expect(crearUsuario).not.toHaveBeenCalled();

    cmp.toggleProyecto('p1');
    cmp.crearUsuario();
    expect(crearUsuario).toHaveBeenCalledTimes(1);
    expect(cmp.usuarios).toHaveLength(1);
  });
});
