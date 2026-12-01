import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ClienteDto, EstadoObra, ProyectoResumen } from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-proyectos',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink],
  templateUrl: './proyectos.component.html',
  styleUrl: './proyectos.component.scss',
})
export class ProyectosComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  proyectos: ProyectoResumen[] = [];
  clientes: ClienteDto[] = [];
  filtroEstado: EstadoObra | 'TODAS' = 'TODAS';
  busquedaObra = '';
  showModal = false;
  showNuevoCliente = false;
  saving = false;
  savingCliente = false;
  loading = true;

  readonly clienteForm = this.fb.nonNullable.group({
    razonSocial: ['', [Validators.required, Validators.minLength(2)]],
    nitCi: ['', [Validators.required, Validators.minLength(4)]],
  });

  readonly form = this.fb.nonNullable.group({
    clienteId: ['', Validators.required],
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    ubicacion: ['', [Validators.required, Validators.maxLength(160)]],
    fechaInicio: [new Date().toISOString().slice(0, 10), Validators.required],
    plazoDias: [120, [Validators.required, Validators.min(1)]],
  });

  get isGerencial(): boolean {
    const rol = this.auth.getCurrentRole();
    return rol === 'ADMIN' || rol === 'GERENTE';
  }

  get filteredProyectos(): ProyectoResumen[] {
    const q = this.busquedaObra.trim().toLowerCase();
    return this.proyectos.filter((p) => {
      const matchEstado = this.filtroEstado === 'TODAS' || p.estado === this.filtroEstado;
      if (!matchEstado) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.ubicacion.toLowerCase().includes(q) ||
        p.clienteNombre.toLowerCase().includes(q)
      );
    });
  }

  get totalPresupuestado(): number {
    return this.proyectos.reduce((acc, p) => acc + p.presupuestoVigente, 0);
  }

  get etiquetaFiltro(): string {
    if (this.filtroEstado === 'TODAS') {
      return 'Todas las obras';
    }
    return this.estadoLabel(this.filtroEstado);
  }

  estadoLabel(estado: EstadoObra): string {
    const labels: Record<EstadoObra, string> = {
      PLANIFICACION: 'Planificación',
      EN_EJECUCION: 'En Ejecución',
      EN_RECEPCION: 'En Recepción',
      EN_GARANTIA: 'En Garantía',
      ENTREGADA: 'Entregada',
    };
    return labels[estado] ?? estado;
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading = true;
    this.api.listarProyectos().subscribe({
      next: (list) => {
        this.proyectos = list;
        this.loading = false;
        if (!this.auth.selectedProyectoId$.value && list.length > 0) {
          const preferida = list.find((p) => p.estado === 'EN_EJECUCION') ?? list[0];
          this.auth.setSelectedProyecto(preferida.id);
        }
      },
      error: () => {
        this.loading = false;
      },
    });

    if (this.isGerencial) {
      this.api.listarClientes().subscribe({
        next: (list) => {
          this.clientes = list;
          if (list.length > 0 && !this.form.controls.clienteId.value) {
            this.form.patchValue({ clienteId: list[0].id });
          }
        },
        error: () => {
          // Clientes opcionales para vista operativa
        },
      });
    }
  }

  seleccionarObra(id: string): void {
    this.auth.setSelectedProyecto(id);
    this.toast.show('Obra activa actualizada en el selector global');
  }

  cambiarEstadoProyecto(proyecto: ProyectoResumen, nuevoEstado: EstadoObra): void {
    if (proyecto.estado === nuevoEstado) return;
    this.api.actualizarEstadoProyecto(proyecto.id, nuevoEstado).subscribe({
      next: () => {
        this.proyectos = this.proyectos.map((p) =>
          p.id === proyecto.id ? { ...p, estado: nuevoEstado } : p,
        );
        this.toast.show(`Estado de "${proyecto.nombre}" actualizado a ${this.estadoLabel(nuevoEstado)}`);
      },
      error: () => this.toast.show('No se pudo actualizar el estado de la obra', 'error'),
    });
  }

  badgeClass(estado: EstadoObra): string {
    const map: Record<EstadoObra, string> = {
      PLANIFICACION: 'b-zinc',
      EN_EJECUCION: 'b-blue',
      EN_RECEPCION: 'b-amber',
      EN_GARANTIA: 'b-amber',
      ENTREGADA: 'b-green',
    };
    return map[estado];
  }

  crearClienteRapido(): void {
    if (this.savingCliente) return;
    if (this.clienteForm.invalid) {
      this.clienteForm.markAllAsTouched();
      this.toast.show('Ingresá razón social (mín. 2 caracteres) y NIT/CI (mín. 4)', 'error');
      return;
    }
    this.savingCliente = true;
    const raw = this.clienteForm.getRawValue();
    this.api.crearCliente(raw).subscribe({
      next: (creado) => {
        this.clientes = [creado, ...this.clientes];
        this.form.patchValue({ clienteId: creado.id });
        this.clienteForm.reset({ razonSocial: '', nitCi: '' });
        this.showNuevoCliente = false;
        this.savingCliente = false;
        this.toast.show(`Cliente "${creado.razonSocial}" creado y seleccionado`);
      },
      error: () => {
        this.savingCliente = false;
        this.toast.show('No se pudo crear el cliente (verificá que el NIT/CI no exista)', 'error');
      },
    });
  }

  crearProyecto(): void {
    if (this.saving) return;
    if (this.clientes.length === 0) {
      this.toast.show('Primero debés registrar un cliente para asociar la obra', 'error');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.show('Completá todos los campos obligatorios de la obra', 'error');
      return;
    }
    this.saving = true;
    const val = this.form.getRawValue();
    this.api
      .crearProyecto({
        ...val,
        fechaInicio: new Date(val.fechaInicio).toISOString(),
        plazoDias: Number(val.plazoDias),
      })
      .subscribe({
        next: (creado) => {
          this.proyectos = [creado, ...this.proyectos];
          this.auth.setSelectedProyecto(creado.id);
          this.showModal = false;
          this.saving = false;
          this.toast.show('Obra registrada con presupuesto inicial v1');
        },
        error: () => {
          this.saving = false;
          this.toast.show('No se pudo registrar la obra', 'error');
        },
      });
  }
}
