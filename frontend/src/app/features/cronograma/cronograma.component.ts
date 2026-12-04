import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ActividadCpmDto,
  CronogramaResumen,
  TipoPrecedencia,
} from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-cronograma',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './cronograma.component.html',
  styleUrl: './cronograma.component.scss',
})
export class CronogramaComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  proyectoId = '';
  vista: 'GANTT' | 'AON' = 'GANTT';
  busquedaActividad = '';
  soloCriticas = false;
  cronograma: CronogramaResumen = { duracionTotal: 0, actividades: [], precedencias: [] };
  showActividadModal = false;
  showPrecedenciaModal = false;

  readonly actividadForm = this.fb.nonNullable.group({
    nombre: ['', Validators.required],
    obrerosAsignados: [2, [Validators.required, Validators.min(1)]],
    duracionDias: [5, [Validators.required, Validators.min(1)]],
  });

  readonly precedenciaForm = this.fb.nonNullable.group({
    predecesoraId: ['', Validators.required],
    sucesoraId: ['', Validators.required],
    tipo: ['FS' as TipoPrecedencia, Validators.required],
    lagDias: [0, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    this.auth.selectedProyectoId$.subscribe((id) => {
      if (id && id !== this.proyectoId) {
        this.proyectoId = id;
        this.cargar();
      }
    });
  }

  get criticasCount(): number {
    return this.cronograma.actividades.filter((a) => a.esCritica).length;
  }

  get filteredActividades(): ActividadCpmDto[] {
    const q = this.busquedaActividad.trim().toLowerCase();
    return this.cronograma.actividades.filter((a) => {
      if (this.soloCriticas && !a.esCritica) return false;
      if (!q) return true;
      return a.nombre.toLowerCase().includes(q);
    });
  }

  get maxDia(): number {
    return Math.max(10, this.cronograma.duracionTotal);
  }

  cargar(): void {
    if (!this.proyectoId) return;
    this.api.obtenerCronograma(this.proyectoId).subscribe({
      next: (res) => {
        this.cronograma = res;
        if (res.actividades.length >= 2) {
          this.precedenciaForm.patchValue({
            predecesoraId: res.actividades[0].id,
            sucesoraId: res.actividades[1].id,
          });
        }
      },
    });
  }

  cambiarCuadrilla(act: ActividadCpmDto, delta: number): void {
    const nuevo = Math.max(1, Math.min(50, act.obrerosAsignados + delta));
    if (nuevo === act.obrerosAsignados) return;
    this.api.ajustarCuadrilla(act.id, nuevo).subscribe({
      next: (res) => {
        this.cronograma = res;
        this.toast.show(`Cuadrilla ajustada a ${nuevo} obrero(s) · Fechas recalculadas`);
      },
      error: () => this.toast.show('Error al ajustar cuadrilla', 'error'),
    });
  }

  crearActividad(): void {
    if (!this.proyectoId) {
      this.toast.show('Primero seleccioná o creá una obra en Proyectos', 'error');
      return;
    }
    if (this.actividadForm.invalid) {
      this.actividadForm.markAllAsTouched();
      this.toast.show('Completá nombre, obreros (mín. 1) y duración válida en días', 'error');
      return;
    }
    const raw = this.actividadForm.getRawValue();
    this.api
      .crearActividadCpm({
        proyectoId: this.proyectoId,
        nombre: raw.nombre,
        obrerosAsignados: Number(raw.obrerosAsignados),
        duracionDias: Number(raw.duracionDias),
      })
      .subscribe({
        next: (res) => {
          this.cronograma = res;
          this.showActividadModal = false;
          this.actividadForm.reset({ nombre: '', obrerosAsignados: 2, duracionDias: 5 });
          this.toast.show('Actividad agregada y ruta crítica recalculada');
        },
        error: () => this.toast.show('No se pudo crear la actividad', 'error'),
      });
  }

  aplicarFraguado48h(): void {
    this.precedenciaForm.patchValue({ tipo: 'FS', lagDias: 2 });
  }

  agregarPrecedencia(): void {
    if (this.precedenciaForm.invalid) {
      this.precedenciaForm.markAllAsTouched();
      this.toast.show('Seleccioná actividad predecesora y sucesora válidas', 'error');
      return;
    }
    const raw = this.precedenciaForm.getRawValue();
    this.api
      .crearPrecedencia({
        predecesoraId: raw.predecesoraId,
        sucesoraId: raw.sucesoraId,
        tipo: raw.tipo,
        lagDias: Number(raw.lagDias),
      })
      .subscribe({
        next: (res) => {
          this.cronograma = res;
          this.showPrecedenciaModal = false;
          this.toast.show('Dependencia agregada y cronograma actualizado');
        },
        error: () => this.toast.show('Dependencia rechazada (no puede crear un ciclo)', 'error'),
      });
  }

  eliminarPrecedencia(predecesoraId: string, sucesoraId: string): void {
    this.api.eliminarPrecedencia(predecesoraId, sucesoraId).subscribe({
      next: (res) => {
        this.cronograma = res;
        this.toast.show('Precedencia eliminada');
      },
    });
  }

  barLeftPct(act: ActividadCpmDto): number {
    return (act.es / this.maxDia) * 100;
  }

  barWidthPct(act: ActividadCpmDto): number {
    return Math.max(4, (act.duracionDias / this.maxDia) * 100);
  }

  aonNodeX(index: number): number {
    return 20 + (index % 4) * 215;
  }

  aonNodeY(index: number): number {
    return 20 + Math.floor(index / 4) * 115;
  }

  nombreActividad(id: string): string {
    return this.cronograma.actividades.find((a) => a.id === id)?.nombre ?? id.slice(0, 6);
  }

  aonEdgePath(predecesoraId: string, sucesoraId: string): string {
    const idxA = this.cronograma.actividades.findIndex((a) => a.id === predecesoraId);
    const idxB = this.cronograma.actividades.findIndex((a) => a.id === sucesoraId);
    if (idxA < 0 || idxB < 0) return '';
    const x1 = this.aonNodeX(idxA) + 180;
    const y1 = this.aonNodeY(idxA) + 42;
    const x2 = this.aonNodeX(idxB);
    const y2 = this.aonNodeY(idxB) + 42;
    const cx = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
  }
}
