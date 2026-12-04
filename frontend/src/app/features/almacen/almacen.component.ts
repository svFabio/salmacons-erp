import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ComparativoMaterial,
  InsumoDto,
  ItemObraDto,
  KardexItemView,
  TipoMovimiento,
} from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-almacen',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './almacen.component.html',
  styleUrl: './almacen.component.scss',
})
export class AlmacenComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly auth = inject(AuthService);
  private readonly outbox = inject(OutboxService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  tab: 'KARDEX' | 'PLAN_VS_REAL' = 'KARDEX';
  proyectoId = '';
  busquedaMaterial = '';
  kardex: KardexItemView[] = [];
  comparativo: ComparativoMaterial[] = [];
  insumos: InsumoDto[] = [];
  itemsObra: ItemObraDto[] = [];
  showMovModal = false;
  saving = false;

  readonly movForm = this.fb.nonNullable.group({
    tipo: ['INGRESO' as TipoMovimiento, Validators.required],
    insumoId: ['', Validators.required],
    itemId: [''],
    cantidad: [1, [Validators.required, Validators.min(0.01)]],
    costoUnitario: [0, Validators.min(0)],
    nroRemision: [''],
    motivo: [''],
  });

  ngOnInit(): void {
    this.api.listarInsumos('MATERIAL').subscribe({
      next: (list) => {
        this.insumos = list;
        if (list.length > 0) {
          this.movForm.patchValue({ insumoId: list[0].id, costoUnitario: Number(list[0].precioBase) });
        }
      },
    });
    this.auth.selectedProyectoId$.subscribe((id) => {
      if (id && id !== this.proyectoId) {
        this.proyectoId = id;
        this.cargar();
      }
    });
  }

  get alertasRopCount(): number {
    return this.kardex.filter((k) => k.alertaRop).length;
  }

  get filteredKardex(): KardexItemView[] {
    const q = this.busquedaMaterial.trim().toLowerCase();
    if (!q) return this.kardex;
    return this.kardex.filter(
      (k) => k.codigo.toLowerCase().includes(q) || k.descripcion.toLowerCase().includes(q),
    );
  }

  get filteredComparativo(): ComparativoMaterial[] {
    const q = this.busquedaMaterial.trim().toLowerCase();
    if (!q) return this.comparativo;
    return this.comparativo.filter(
      (c) => c.codigo.toLowerCase().includes(q) || c.descripcion.toLowerCase().includes(q),
    );
  }

  get valorInventario(): number {
    return this.kardex.reduce((acc, k) => acc + k.valorTotal, 0);
  }

  get previewNuevoCpp(): number {
    const raw = this.movForm.getRawValue();
    const k = this.kardex.find((x) => x.insumoId === raw.insumoId);
    if (!k) return Number(raw.costoUnitario) || 0;
    if (raw.tipo !== 'INGRESO' && raw.tipo !== 'REMANENTE') return k.cppActual;
    const totalQty = k.saldoCantidad + Number(raw.cantidad);
    if (totalQty <= 0) return 0;
    const totalVal = k.saldoCantidad * k.cppActual + Number(raw.cantidad) * Number(raw.costoUnitario);
    return Math.round((totalVal / totalQty) * 100) / 100;
  }

  cargar(): void {
    if (!this.proyectoId) return;
    this.api.obtenerKardex(this.proyectoId).subscribe({
      next: (rows) => (this.kardex = rows),
    });
    this.api.compararPlanificadoVsReal(this.proyectoId).subscribe({
      next: (rows) => (this.comparativo = rows),
    });
    this.api.listarVersionesPresupuesto(this.proyectoId).subscribe({
      next: (vers) => {
        const activa = vers.find((v) => v.estado === 'APROBADA') ?? vers[0];
        this.itemsObra = activa ? activa.rubros.flatMap((r) => r.items) : [];
      },
    });
  }

  abrirModal(tipo: TipoMovimiento): void {
    this.movForm.patchValue({ tipo });
    this.showMovModal = true;
  }

  async registrarMovimiento(): Promise<void> {
    if (this.saving) return;
    if (!this.proyectoId) {
      this.toast.show('Primero seleccioná o creá una obra en Proyectos', 'error');
      return;
    }
    if (this.insumos.length === 0) {
      this.toast.show('Primero creá al menos un material en Presupuestos > Insumos', 'error');
      return;
    }
    if (this.movForm.invalid) {
      this.movForm.markAllAsTouched();
      this.toast.show('Completá material y cantidad válida (mayor a 0)', 'error');
      return;
    }
    const raw = this.movForm.getRawValue();
    if (raw.tipo === 'EGRESO' && !raw.itemId) {
      this.toast.show('Todo egreso requiere seleccionar la partida de destino', 'error');
      return;
    }

    const payload = {
      id: crypto.randomUUID(),
      proyectoId: this.proyectoId,
      insumoId: raw.insumoId,
      itemId: raw.itemId || undefined,
      tipo: raw.tipo,
      cantidad: Number(raw.cantidad),
      costoUnitario: raw.tipo === 'INGRESO' || raw.tipo === 'REMANENTE' ? Number(raw.costoUnitario) : undefined,
      nroRemision: raw.nroRemision || undefined,
      motivo: raw.motivo || undefined,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.outbox.encolar('MOVIMIENTO_ALMACEN', `${raw.tipo} x${raw.cantidad}`, payload, payload.id);
      this.showMovModal = false;
      this.toast.show('Sin conexión: movimiento guardado en el dispositivo para sincronizar luego');
      return;
    }

    this.saving = true;
    this.api.registrarMovimiento(payload).subscribe({
      next: () => {
        this.saving = false;
        this.showMovModal = false;
        this.cargar();
        this.toast.show(`Movimiento registrado y stock actualizado`);
      },
      error: () => {
        this.saving = false;
        this.toast.show('Movimiento rechazado (stock insuficiente o regla de obra)', 'error');
      },
    });
  }
}
