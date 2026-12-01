import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ActaRecepcionDto,
  CertificadoAvanceDto,
  ItemObraDto,
  LiquidacionFinalDto,
  ObservacionActaItem,
  TipoRecepcion,
} from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-avance-cierre',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './avance-cierre.component.html',
  styleUrl: './avance-cierre.component.scss',
})
export class AvanceCierreComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly auth = inject(AuthService);
  private readonly outbox = inject(OutboxService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  tab: 'AVANCE' | 'CERTIFICADOS' | 'CIERRE' = 'AVANCE';
  proyectoId = '';
  itemsObra: ItemObraDto[] = [];
  certificado: CertificadoAvanceDto | null = null;
  acta: ActaRecepcionDto | null = null;
  liquidacion: LiquidacionFinalDto | null = null;

  readonly avanceForm = this.fb.nonNullable.group({
    itemId: ['', Validators.required],
    cantidadEjecutada: [1, [Validators.required, Validators.min(0.01)]],
    fotoUrl: ['https://res.cloudinary.com/salmatecons/image/upload/obra-evidencia.jpg'],
    fotoDesc: ['Avance verificado en obra'],
    visibleCliente: [true],
  });

  fechaCorte = new Date().toISOString().slice(0, 10);
  tipoActa: TipoRecepcion = 'PROVISIONAL';
  diasGarantia = 90;
  observaciones: ObservacionActaItem[] = [
    { descripcion: 'Resane puntual en fachada norte', responsable: 'Ing. Obra', subsanada: false },
  ];

  get isGerencial(): boolean {
    const r = this.auth.getCurrentRole();
    return r === 'ADMIN' || r === 'GERENTE';
  }

  ngOnInit(): void {
    this.auth.selectedProyectoId$.subscribe((id) => {
      if (id && id !== this.proyectoId) {
        this.proyectoId = id;
        this.cargarItems();
      }
    });
  }

  cargarItems(): void {
    if (!this.proyectoId) return;
    this.api.listarVersionesPresupuesto(this.proyectoId).subscribe({
      next: (vers) => {
        const activa = vers.find((v) => v.estado === 'APROBADA') ?? vers[0];
        this.itemsObra = activa ? activa.rubros.flatMap((r) => r.items) : [];
        if (this.itemsObra.length > 0 && !this.avanceForm.controls.itemId.value) {
          this.avanceForm.patchValue({ itemId: this.itemsObra[0].id });
        }
      },
    });
  }

  async registrarAvance(): Promise<void> {
    if (this.avanceForm.invalid) return;
    const raw = this.avanceForm.getRawValue();
    const payload = {
      id: crypto.randomUUID(),
      itemId: raw.itemId,
      fecha: new Date().toISOString(),
      cantidadEjecutada: Number(raw.cantidadEjecutada),
      fotos: raw.fotoUrl
        ? [
            {
              id: crypto.randomUUID(),
              cloudinaryUrl: raw.fotoUrl,
              descripcion: raw.fotoDesc,
              visibleCliente: raw.visibleCliente,
            },
          ]
        : [],
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.outbox.encolar('AVANCE_ITEM', `Avance +${raw.cantidadEjecutada}`, payload, payload.id);
      this.toast.show('Sin conexión: avance físico guardado en el dispositivo para sincronizar luego');
      return;
    }

    this.api.registrarAvanceItem(payload).subscribe({
      next: () => this.toast.show('Avance físico y foto registrados sin sobre-ejecución'),
      error: () => this.toast.show('Avance rechazado (supera volumen contratado)', 'error'),
    });
  }

  emitirCertificado(): void {
    if (!this.proyectoId) return;
    this.api.emitirCertificado(this.proyectoId, new Date(this.fechaCorte).toISOString()).subscribe({
      next: (cert) => {
        this.certificado = cert;
        this.toast.show(`Certificado N° ${cert.numeroCertificado} emitido`);
      },
      error: () => this.toast.show('No existen avances pendientes por certificar', 'error'),
    });
  }

  agregarObservacion(): void {
    this.observaciones = [
      ...this.observaciones,
      { descripcion: 'Nueva observación técnica', responsable: 'Supervisión', subsanada: false },
    ];
  }

  registrarActa(): void {
    if (!this.proyectoId) return;
    this.api
      .registrarActa({
        proyectoId: this.proyectoId,
        tipo: this.tipoActa,
        fechaActa: new Date().toISOString(),
        diasGarantia: Number(this.diasGarantia),
        observaciones: this.observaciones,
      })
      .subscribe({
        next: (acta) => {
          this.acta = acta;
          this.toast.show(`Acta de Recepción ${acta.tipo} registrada`);
        },
        error: () =>
          this.toast.show('Debe subsanar observaciones provisionales antes de Recepción Definitiva', 'error'),
      });
  }

  generarLiquidacionFinal(): void {
    if (!this.proyectoId) return;
    this.api.generarLiquidacionFinal(this.proyectoId).subscribe({
      next: (liq) => {
        this.liquidacion = liq;
        this.toast.show('Liquidación Final cerrada exitosamente');
      },
      error: () => this.toast.show('Requiere Acta de Recepción Definitiva previa', 'error'),
    });
  }
}
