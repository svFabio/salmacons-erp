import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ContratoDestajoView,
  ItemObraDto,
  PeriodicidadPago,
  PlanillaResultDto,
  SemaforoDestajo,
  TrabajadorDto,
} from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-mano-de-obra',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './mano-de-obra.component.html',
  styleUrl: './mano-de-obra.component.scss',
})
export class ManoDeObraComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly auth = inject(AuthService);
  private readonly outbox = inject(OutboxService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  tab: 'ASISTENCIA' | 'PLANILLA' | 'DESTAJO' = 'ASISTENCIA';
  proyectoId = '';
  busquedaTrabajador = '';
  fechaAsistencia = new Date().toISOString().slice(0, 10);
  trabajadores: TrabajadorDto[] = [];
  asistencias: Record<string, number> = {};
  contratos: ContratoDestajoView[] = [];
  itemsObra: ItemObraDto[] = [];
  planilla: PlanillaResultDto | null = null;
  showTrabajadorModal = false;
  showContratoModal = false;

  readonly trabajadorForm = this.fb.nonNullable.group({
    ci: ['', Validators.required],
    nombreCompleto: ['', Validators.required],
    categoria: ['Albañil 1ra', Validators.required],
    jornalDiario: [160, [Validators.required, Validators.min(1)]],
  });

  readonly anticipoForm = this.fb.nonNullable.group({
    trabajadorId: ['', Validators.required],
    monto: [100, [Validators.required, Validators.min(1)]],
    observacion: ['Adelanto semanal'],
  });

  readonly planillaForm = this.fb.nonNullable.group({
    periodicidad: ['SEMANAL' as PeriodicidadPago, Validators.required],
    fechaInicio: [new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10), Validators.required],
    fechaFin: [new Date().toISOString().slice(0, 10), Validators.required],
  });

  readonly contratoForm = this.fb.nonNullable.group({
    itemId: ['', Validators.required],
    contratista: ['', Validators.required],
    precioPactado: [45, [Validators.required, Validators.min(1)]],
    cantidadContratada: [100, [Validators.required, Validators.min(1)]],
    pctGarantia: [5, [Validators.required, Validators.min(0), Validators.max(15)]],
    fechaInicio: [new Date().toISOString().slice(0, 10), Validators.required],
    fechaFin: [new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), Validators.required],
  });

  cantidadCertificar: Record<string, number> = {};

  get isGerencial(): boolean {
    const r = this.auth.getCurrentRole();
    return r === 'ADMIN' || r === 'GERENTE';
  }

  get filteredTrabajadores(): TrabajadorDto[] {
    const q = this.busquedaTrabajador.trim().toLowerCase();
    if (!q) return this.trabajadores;
    return this.trabajadores.filter(
      (t) =>
        t.nombreCompleto.toLowerCase().includes(q) ||
        t.ci.toLowerCase().includes(q) ||
        t.categoria.toLowerCase().includes(q),
    );
  }

  ngOnInit(): void {
    this.cargarTrabajadores();
    this.auth.selectedProyectoId$.subscribe((id) => {
      if (id && id !== this.proyectoId) {
        this.proyectoId = id;
        this.cargarProyectoData();
      }
    });
  }

  cargarTrabajadores(): void {
    this.api.listarTrabajadores().subscribe({
      next: (list) => {
        this.trabajadores = list;
        for (const t of list) {
          this.asistencias[t.id] ??= 1;
        }
        if (list.length > 0 && !this.anticipoForm.controls.trabajadorId.value) {
          this.anticipoForm.patchValue({ trabajadorId: list[0].id });
        }
      },
    });
  }

  cargarProyectoData(): void {
    if (!this.proyectoId) return;
    this.api.listarContratosDestajo(this.proyectoId).subscribe({
      next: (list) => (this.contratos = list),
    });
    this.api.listarVersionesPresupuesto(this.proyectoId).subscribe({
      next: (vers) => {
        const activa = vers.find((v) => v.estado === 'APROBADA') ?? vers[0];
        this.itemsObra = activa ? activa.rubros.flatMap((r) => r.items) : [];
        if (this.itemsObra.length > 0 && !this.contratoForm.controls.itemId.value) {
          this.contratoForm.patchValue({ itemId: this.itemsObra[0].id });
        }
      },
    });
  }

  marcarFraccion(trabajadorId: string, fraccion: number): void {
    this.asistencias[trabajadorId] = fraccion;
  }

  async guardarAsistenciaDia(): Promise<void> {
    if (!this.proyectoId || this.trabajadores.length === 0) return;
    const registros = this.trabajadores.map((t) => ({
      id: crypto.randomUUID(),
      trabajadorId: t.id,
      fecha: new Date(this.fechaAsistencia).toISOString(),
      fraccion: this.asistencias[t.id] ?? 0,
    }));
    const payload = { proyectoId: this.proyectoId, registros };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.outbox.encolar(
        'ASISTENCIA_JORNAL',
        `Asistencia ${this.fechaAsistencia} (${registros.length} obreros)`,
        payload,
      );
      this.toast.show('Sin conexión: asistencia guardada en el dispositivo para sincronizar luego');
      return;
    }

    this.api.registrarAsistencias(payload).subscribe({
      next: () => this.toast.show('Asistencia diaria registrada con éxito'),
      error: () => this.toast.show('Error registrando asistencia', 'error'),
    });
  }

  crearTrabajador(): void {
    if (this.trabajadorForm.invalid) return;
    const raw = this.trabajadorForm.getRawValue();
    this.api.crearTrabajador({ ...raw, jornalDiario: Number(raw.jornalDiario) }).subscribe({
      next: (t) => {
        this.trabajadores = [t, ...this.trabajadores];
        this.asistencias[t.id] = 1;
        this.showTrabajadorModal = false;
        this.toast.show('Trabajador registrado en planilla maestra');
      },
      error: () => this.toast.show('Error registrando trabajador', 'error'),
    });
  }

  registrarAnticipo(): void {
    if (!this.proyectoId || this.anticipoForm.invalid) return;
    const raw = this.anticipoForm.getRawValue();
    this.api
      .registrarAnticipo({
        proyectoId: this.proyectoId,
        trabajadorId: raw.trabajadorId,
        fecha: new Date().toISOString(),
        monto: Number(raw.monto),
        observacion: raw.observacion,
      })
      .subscribe({
        next: () => this.toast.show('Anticipo descontable registrado'),
        error: () => this.toast.show('No se pudo registrar el anticipo', 'error'),
      });
  }

  generarPlanilla(): void {
    if (!this.proyectoId || this.planillaForm.invalid) return;
    const raw = this.planillaForm.getRawValue();
    this.api
      .generarPlanilla({
        proyectoId: this.proyectoId,
        periodicidad: raw.periodicidad,
        fechaInicio: new Date(raw.fechaInicio).toISOString(),
        fechaFin: new Date(raw.fechaFin).toISOString(),
      })
      .subscribe({
        next: (res) => {
          this.planilla = res;
          this.toast.show(`Planilla ${raw.periodicidad} liquidada`);
        },
        error: () => this.toast.show('Error generando planilla', 'error'),
      });
  }

  crearContratoDestajo(): void {
    if (!this.proyectoId || this.contratoForm.invalid) return;
    const raw = this.contratoForm.getRawValue();
    this.api
      .crearContratoDestajo({
        proyectoId: this.proyectoId,
        itemId: raw.itemId,
        contratista: raw.contratista,
        precioPactado: Number(raw.precioPactado),
        cantidadContratada: Number(raw.cantidadContratada),
        pctGarantia: Number(raw.pctGarantia),
        fechaInicio: new Date(raw.fechaInicio).toISOString(),
        fechaFin: new Date(raw.fechaFin).toISOString(),
      })
      .subscribe({
        next: () => {
          this.showContratoModal = false;
          this.cargarProyectoData();
          this.toast.show('Contrato a destajo creado');
        },
        error: () => this.toast.show('Error creando contrato a destajo', 'error'),
      });
  }

  async certificarDestajo(contratoId: string): Promise<void> {
    const cantidad = Number(this.cantidadCertificar[contratoId] ?? 0);
    if (cantidad <= 0) return;
    const payload = {
      id: crypto.randomUUID(),
      contratoId,
      fecha: new Date().toISOString(),
      cantidadMedida: cantidad,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.outbox.encolar('AVANCE_DESTAJO', `Destajo ${cantidad} u`, payload, payload.id);
      this.toast.show('Sin conexión: medición guardada en el dispositivo para sincronizar luego');
      return;
    }

    this.api.certificarDestajo(payload).subscribe({
      next: () => {
        this.cantidadCertificar[contratoId] = 0;
        this.cargarProyectoData();
        this.toast.show('Avance a destajo certificado con retención de garantía');
      },
      error: () => this.toast.show('Error certificando avance a destajo', 'error'),
    });
  }

  liberarGarantia(contratoId: string): void {
    this.api.liberarGarantia(contratoId).subscribe({
      next: () => {
        this.cargarProyectoData();
        this.toast.show('Fondo de garantía 5% liberado al contratista');
      },
      error: () => this.toast.show('Error liberando fondo de garantía', 'error'),
    });
  }

  ultimoSemaforo(c: ContratoDestajoView): SemaforoDestajo {
    return c.avances[c.avances.length - 1]?.semaforo ?? 'VERDE';
  }

  totalGarantiaRetenida(c: ContratoDestajoView): number {
    return c.avances.reduce((acc, a) => acc + Number(a.montoRetenidoGarantia), 0);
  }
}
