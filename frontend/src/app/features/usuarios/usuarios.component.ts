import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { ToastService } from '../../core/services/toast.service';
import { User, UserRole } from '../../core/models/user.model';
import { ProyectoResumen } from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './usuarios.component.html',
  styleUrl: './usuarios.component.scss',
})
export class UsuariosComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  usuarios: User[] = [];
  proyectos: ProyectoResumen[] = [];
  selectedProjectIds: string[] = [];
  busquedaUsuario = '';
  filtroRol: UserRole | 'TODOS' = 'TODOS';
  showModal = false;
  saving = false;
  errorRls = '';

  readonly roles: UserRole[] = ['ADMIN', 'GERENTE', 'ALMACENERO', 'CAPATAZ'];

  readonly form = this.fb.nonNullable.group({
    nombreCompleto: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    rol: ['CAPATAZ' as UserRole, Validators.required],
  });

  ngOnInit(): void {
    this.api.listarUsuarios().subscribe({
      next: (list) => (this.usuarios = list),
      error: () => this.toast.show('Error cargando usuarios', 'error'),
    });
    this.api.listarProyectos().subscribe({
      next: (list) => (this.proyectos = list),
      error: () => {
        // Sin obras disponibles
      },
    });
  }

  get filteredUsuarios(): User[] {
    const q = this.busquedaUsuario.trim().toLowerCase();
    return this.usuarios.filter((u) => {
      const matchRol = this.filtroRol === 'TODOS' || u.rol === this.filtroRol;
      if (!matchRol) return false;
      if (!q) return true;
      return u.nombreCompleto.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }

  get requiereObra(): boolean {
    const rol = this.form.controls.rol.value;
    return rol === 'CAPATAZ' || rol === 'ALMACENERO';
  }

  toggleProyecto(id: string): void {
    if (this.selectedProjectIds.includes(id)) {
      this.selectedProjectIds = this.selectedProjectIds.filter((p) => p !== id);
    } else {
      this.selectedProjectIds = [...this.selectedProjectIds, id];
    }
    this.errorRls = '';
  }

  crearUsuario(): void {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.requiereObra && this.selectedProjectIds.length === 0) {
      this.errorRls = 'Capataz y Almacenero requieren al menos una obra asignada.';
      return;
    }
    this.saving = true;
    const raw = this.form.getRawValue();
    this.api
      .crearUsuario({
        ...raw,
        proyectoIds: this.selectedProjectIds,
      })
      .subscribe({
        next: (creado) => {
          this.usuarios = [creado, ...this.usuarios];
          this.showModal = false;
          this.saving = false;
          this.selectedProjectIds = [];
          this.form.reset({
            nombreCompleto: '',
            email: '',
            password: '',
            rol: 'CAPATAZ',
          });
          this.toast.show('Usuario registrado correctamente');
        },
        error: () => {
          this.saving = false;
          this.toast.show('No se pudo crear el usuario', 'error');
        },
      });
  }
}
