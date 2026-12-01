import { Component, OnInit, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { ProyectoResumen } from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AsyncPipe],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly api = inject(SalmateconsApiService);
  public readonly outbox = inject(OutboxService);
  public readonly toast = inject(ToastService);

  proyectos: ProyectoResumen[] = [];
  selectedProyectoId = '';

  pendingCount$ = this.outbox.items$.pipe(
    map((items) => items.filter((i) => i.estado === 'PENDIENTE').length),
  );

  get role() {
    return this.authService.getCurrentRole();
  }

  get roleLabel(): string {
    const labels: Record<string, string> = {
      ADMIN: 'Administrador',
      GERENTE: 'Gerente General',
      ALMACENERO: 'Almacenero',
      CAPATAZ: 'Capataz de Obra',
    };
    return this.role ? (labels[this.role] ?? this.role) : 'Usuario';
  }

  get initials(): string {
    return this.authService.getInitials();
  }

  get isGerencial(): boolean {
    return this.role === 'ADMIN' || this.role === 'GERENTE';
  }

  ngOnInit(): void {
    this.selectedProyectoId = this.authService.selectedProyectoId$.value;
    this.authService.selectedProyectoId$.subscribe((id) => {
      if (id && id !== this.selectedProyectoId) {
        this.selectedProyectoId = id;
        if (!this.proyectos.some((p) => p.id === id)) {
          this.cargarProyectos(false);
        }
      }
    });
    this.cargarProyectos(true);
  }

  private cargarProyectos(autoSelect: boolean): void {
    this.api.listarProyectos().subscribe({
      next: (list) => {
        this.proyectos = list;
        if (autoSelect && !this.selectedProyectoId && list.length > 0) {
          const preferida = list.find((p) => p.estado === 'EN_EJECUCION') ?? list[0];
          this.onProyectoChange(preferida.id);
        }
      },
      error: () => {
        // Offline fallback: conserva selección local
      },
    });
  }

  onProyectoSelect(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    if (target) {
      this.onProyectoChange(target.value);
    }
  }

  onProyectoChange(id: string): void {
    this.selectedProyectoId = id;
    this.authService.setSelectedProyecto(id);
  }

  logout(): void {
    this.authService.logout();
    this.toast.show('Sesión cerrada con éxito');
    void this.router.navigate(['/login']);
  }
}
