import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import {
  CascadaCabocoDto,
  CorteDiametroResultado,
  ExplosionInsumoDto,
  InsumoDto,
  ItemObraDto,
  OrdenCambioDto,
  PresupuestoRubroDto,
  TipoInsumo,
  VersionPresupuestoDto,
} from '../../core/models/salmatecons.models';

type TabPresupuesto = 'PRESUPUESTO' | 'INSUMOS' | 'VERSIONES';
type SubTabPartida = 'COMPUTOS' | 'APU' | 'CORTES';

interface FilaComputoLocal {
  elemento: string;
  veces: number;
  largo: number;
  altoOAncho: number;
  profundidad: number;
  vanos: number;
}

interface CorteLinealLocal {
  materialEtiqueta: string;
  diametroMm: number;
  longitudPiezaM: number;
  cantidadPiezas: number;
}

interface LineaApuLocal {
  insumoId: string;
  codigo: string;
  descripcion: string;
  tipo: TipoInsumo;
  unidad: string;
  precioBase: number;
  rendimiento: number;
  factorMerma: number;
}

@Component({
  selector: 'app-presupuestos',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './presupuestos.component.html',
  styleUrl: './presupuestos.component.scss',
})
export class PresupuestosComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  activeTab: TabPresupuesto = 'PRESUPUESTO';
  subTabPartida: SubTabPartida = 'COMPUTOS';
  proyectoId = '';

  // Catálogo de Insumos
  insumos: InsumoDto[] = [];
  filtroTipoInsumo: TipoInsumo | 'TODOS' = 'TODOS';
  busquedaInsumo = '';
  showInsumoModal = false;
  editingInsumoId: string | null = null;
  confirmDeleteInsumoId: string | null = null;
  showImportModal = false;
  csvText =
    'CEM-01;Cemento Portland COBOCE IP-30;MATERIAL;BLS;62.5\nMO-ALB;Albañil de Primera;MANO_OBRA;HR;28\nEQ-VIB;Vibradora de Concreto;EQUIPO;HR;25';

  readonly insumoForm = this.fb.nonNullable.group({
    codigo: ['', Validators.required],
    descripcion: ['', Validators.required],
    tipo: ['MATERIAL' as TipoInsumo, Validators.required],
    unidad: ['UND', Validators.required],
    precioBase: [10, [Validators.required, Validators.min(0.01)]],
    stockMinimo: [0, [Validators.required, Validators.min(0)]],
    proveedor: [''],
  });

  // Versiones, Rubros & Partidas
  versiones: VersionPresupuestoDto[] = [];
  selectedVersion: VersionPresupuestoDto | null = null;
  selectedItem: ItemObraDto | null = null;
  busquedaPartida = '';
  showRubroModal = false;
  showItemModal = false;
  targetRubroId = '';

  readonly rubroForm = this.fb.nonNullable.group({
    codigo: ['', Validators.required],
    nombre: ['', Validators.required],
    orden: [1, [Validators.required, Validators.min(1)]],
  });

  readonly itemForm = this.fb.nonNullable.group({
    codigo: ['', Validators.required],
    descripcion: ['', Validators.required],
    unidad: ['m3', Validators.required],
    rendimientoDiario: [1, [Validators.required, Validators.min(0.01)]],
  });

  // Cómputos Métricos
  esCimientoCorrido = false;
  computosFilas: FilaComputoLocal[] = [];

  // Optimización de Cortes Lineales (acero, perfiles, tuberías, etc.)
  longitudBarraM = 12;
  cortesLineales: CorteLinealLocal[] = [
    { materialEtiqueta: 'Fierro Corrugado Ø 12mm', diametroMm: 12, longitudPiezaM: 4.8, cantidadPiezas: 6 },
    { materialEtiqueta: 'Fierro Corrugado Ø 8mm', diametroMm: 8, longitudPiezaM: 1.4, cantidadPiezas: 12 },
  ];
  resultadosCortes: CorteDiametroResultado[] = [];

  // APU CABOCO
  lineasApu: LineaApuLocal[] = [];
  nuevoInsumoApuId = '';
  cascadaCaboco: CascadaCabocoDto | null = null;

  // Explosión & Órdenes de Cambio
  explosion: ExplosionInsumoDto[] = [];
  ordenesCambio: OrdenCambioDto[] = [];
  readonly ordenForm = this.fb.nonNullable.group({
    codigo: ['OC-01', Validators.required],
    descripcion: ['', Validators.required],
    montoAdicional: [0, Validators.required],
    aprobada: [true],
  });

  ngOnInit(): void {
    this.cargarInsumos();
    this.auth.selectedProyectoId$.subscribe((id) => {
      if (id && id !== this.proyectoId) {
        this.proyectoId = id;
        this.selectedVersion = null;
        this.selectedItem = null;
        this.computosFilas = [];
        this.lineasApu = [];
        this.resultadosCortes = [];
        this.cargarProyectoData();
      }
    });
  }

  get isVersionEditable(): boolean {
    return this.selectedVersion?.estado === 'BORRADOR';
  }

  get filteredInsumos(): InsumoDto[] {
    const q = this.busquedaInsumo.trim().toLowerCase();
    return this.insumos.filter((i) => {
      const matchTipo = this.filtroTipoInsumo === 'TODOS' || i.tipo === this.filtroTipoInsumo;
      if (!matchTipo) return false;
      if (!q) return true;
      return (
        i.codigo.toLowerCase().includes(q) ||
        i.descripcion.toLowerCase().includes(q) ||
        (i.proveedor ?? '').toLowerCase().includes(q)
      );
    });
  }

  get filteredRubros(): PresupuestoRubroDto[] {
    const rubros = this.selectedVersion?.rubros ?? [];
    const q = this.busquedaPartida.trim().toLowerCase();
    if (!q) return rubros;
    return rubros
      .map((r) => ({
        ...r,
        items: r.items.filter(
          (it) =>
            it.codigo.toLowerCase().includes(q) ||
            it.descripcion.toLowerCase().includes(q) ||
            r.nombre.toLowerCase().includes(q),
        ),
      }))
      .filter((r) => r.items.length > 0 || r.nombre.toLowerCase().includes(q));
  }

  get totalPresupuestoCalculado(): number {
    return (this.selectedVersion?.rubros ?? []).reduce(
      (sumR, r) => sumR + this.subtotalRubro(r),
      0,
    );
  }

  get totalComputosNeto(): number {
    return this.computosFilas.reduce((acc, f) => {
      const p = f.profundidad > 0 ? f.profundidad : 1;
      return acc + Math.max(0, Number(f.veces) * Number(f.largo) * Number(f.altoOAncho) * p - Number(f.vanos));
    }, 0);
  }

  get apuTotalesLocal(): { mat: number; mo: number; eq: number; cd: number; puEst: number } {
    let mat = 0;
    let mo = 0;
    let eq = 0;
    for (const l of this.lineasApu) {
      const parcial = Number(l.rendimiento) * (1 + Number(l.factorMerma)) * Number(l.precioBase);
      if (l.tipo === 'MATERIAL') mat += parcial;
      else if (l.tipo === 'MANO_OBRA') mo += parcial;
      else eq += parcial;
    }
    const cargas = mo * 0.55;
    const cd = mat + mo + eq;
    const gg = (cd + cargas) * 0.1;
    const util = (cd + cargas + gg) * 0.1;
    const imp = (cd + cargas + gg + util) * 0.0309;
    return { mat, mo, eq, cd, puEst: cd + cargas + gg + util + imp };
  }

  subtotalRubro(rubro: PresupuestoRubroDto): number {
    return rubro.items.reduce(
      (acc, it) => acc + Number(it.volumenNeto) * Number(it.precioUnitario),
      0,
    );
  }

  tipoInsumoLabel(tipo: TipoInsumo): string {
    const map: Record<TipoInsumo, string> = {
      MATERIAL: 'Material',
      MANO_OBRA: 'Mano de Obra',
      EQUIPO: 'Equipo',
    };
    return map[tipo] ?? tipo;
  }

  cargarInsumos(): void {
    this.api.listarInsumos().subscribe({
      next: (list) => {
        this.insumos = list;
        if (list.length > 0 && !this.nuevoInsumoApuId) {
          this.nuevoInsumoApuId = list[0].id;
        }
      },
    });
  }

  cargarProyectoData(preserveVersionId?: string, preserveItemId?: string): void {
    if (!this.proyectoId) return;
    this.api.listarVersionesPresupuesto(this.proyectoId).subscribe({
      next: (list) => {
        this.versiones = list;
        const targetId = preserveVersionId ?? this.selectedVersion?.id;
        this.selectedVersion =
          (targetId ? list.find((v) => v.id === targetId) : undefined) ??
          list.find((v) => v.estado === 'BORRADOR') ??
          list[list.length - 1] ??
          null;

        const targetItemId = preserveItemId ?? this.selectedItem?.id;
        let foundItem: ItemObraDto | null = null;
        if (targetItemId && this.selectedVersion) {
          for (const r of this.selectedVersion.rubros) {
            const match = r.items.find((it) => it.id === targetItemId);
            if (match) {
              foundItem = match;
              break;
            }
          }
        }
        const fallbackItem = this.selectedVersion?.rubros[0]?.items[0] ?? null;
        this.seleccionarItem(foundItem ?? fallbackItem);

        if (this.selectedVersion) {
          this.cargarExplosion(this.selectedVersion.id);
        } else {
          this.explosion = [];
        }
      },
    });
    this.api.listarOrdenesCambio(this.proyectoId).subscribe({
      next: (list) => (this.ordenesCambio = list),
    });
  }

  seleccionarVersion(versionId: string): void {
    const found = this.versiones.find((v) => v.id === versionId) ?? null;
    this.selectedVersion = found;
    const firstItem = found?.rubros[0]?.items[0] ?? null;
    this.seleccionarItem(firstItem);
    if (found) {
      this.cargarExplosion(found.id);
    }
  }

  seleccionarItem(item: ItemObraDto | null): void {
    this.selectedItem = item;
    this.cascadaCaboco = null;
    this.resultadosCortes = [];

    if (!item) {
      this.esCimientoCorrido = false;
      this.computosFilas = [];
      this.lineasApu = [];
      return;
    }

    const meta = item.metadata;
    this.esCimientoCorrido = Boolean(meta?.esCimientoCorrido);
    if (meta?.filas && meta.filas.length > 0) {
      this.computosFilas = meta.filas.map((f) => ({
        elemento: f.elemento,
        veces: Number(f.veces),
        largo: Number(f.largo),
        altoOAncho: Number(f.altoOAncho),
        profundidad: Number(f.profundidad ?? 0),
        vanos: Number(f.vanos),
      }));
    } else {
      this.computosFilas = [
        { elemento: '', veces: 1, largo: 0, altoOAncho: 0, profundidad: 0, vanos: 0 },
      ];
    }

    if (item.composicionesApu && item.composicionesApu.length > 0) {
      this.lineasApu = item.composicionesApu.map((c) => ({
        insumoId: c.insumoId,
        codigo: c.insumo?.codigo ?? '',
        descripcion: c.insumo?.descripcion ?? 'Insumo',
        tipo: c.insumo?.tipo ?? 'MATERIAL',
        unidad: c.insumo?.unidad ?? 'UND',
        precioBase: Number(c.insumo?.precioBase ?? 0),
        rendimiento: Number(c.rendimiento),
        factorMerma: Number(c.factorMerma),
      }));
    } else {
      this.lineasApu = [];
    }
  }

  cargarExplosion(versionId: string): void {
    this.api.explosionInsumos(versionId).subscribe({
      next: (rows) => (this.explosion = rows),
      error: () => {
        this.explosion = [];
      },
    });
  }

  abrirNuevoInsumo(): void {
    this.editingInsumoId = null;
    this.insumoForm.reset({
      codigo: '',
      descripcion: '',
      tipo: 'MATERIAL',
      unidad: 'UND',
      precioBase: 10,
      stockMinimo: 0,
      proveedor: '',
    });
    this.insumoForm.controls.codigo.enable();
    this.showInsumoModal = true;
  }

  abrirEditarInsumo(ins: InsumoDto): void {
    this.editingInsumoId = ins.id;
    this.insumoForm.reset({
      codigo: ins.codigo,
      descripcion: ins.descripcion,
      tipo: ins.tipo,
      unidad: ins.unidad,
      precioBase: Number(ins.precioBase),
      stockMinimo: Number(ins.stockMinimo),
      proveedor: ins.proveedor ?? '',
    });
    this.insumoForm.controls.codigo.disable();
    this.showInsumoModal = true;
  }

  guardarInsumo(): void {
    if (this.insumoForm.invalid) {
      this.insumoForm.markAllAsTouched();
      this.toast.show('Complete todos los campos obligatorios del insumo', 'error');
      return;
    }
    const raw = this.insumoForm.getRawValue();
    if (this.editingInsumoId) {
      this.api
        .actualizarInsumo(this.editingInsumoId, {
          descripcion: raw.descripcion,
          tipo: raw.tipo,
          unidad: raw.unidad,
          precioBase: Number(raw.precioBase),
          stockMinimo: Number(raw.stockMinimo),
          proveedor: raw.proveedor || undefined,
        })
        .subscribe({
          next: (updated) => {
            this.insumos = this.insumos.map((i) => (i.id === updated.id ? updated : i));
            this.showInsumoModal = false;
            this.toast.show('Insumo actualizado correctamente');
          },
          error: () => this.toast.show('No se pudo actualizar el insumo', 'error'),
        });
      return;
    }

    this.api
      .crearInsumo({
        ...raw,
        precioBase: Number(raw.precioBase),
        stockMinimo: Number(raw.stockMinimo),
        proveedor: raw.proveedor || undefined,
      })
      .subscribe({
        next: (insumo) => {
          this.insumos = [insumo, ...this.insumos];
          this.showInsumoModal = false;
          this.toast.show('Insumo agregado al catálogo maestro');
        },
        error: () => this.toast.show('Error registrando insumo (verifique código único)', 'error'),
      });
  }

  eliminarInsumo(id: string): void {
    this.api.eliminarInsumo(id).subscribe({
      next: (res) => {
        this.insumos = this.insumos.filter((i) => i.id !== id);
        this.confirmDeleteInsumoId = null;
        this.toast.show(
          res.archivado
            ? 'Insumo inactivado (posee historial en presupuestos o almacén)'
            : 'Insumo eliminado del catálogo',
        );
      },
      error: () => {
        this.confirmDeleteInsumoId = null;
        this.toast.show('No se pudo dar de baja el insumo', 'error');
      },
    });
  }

  importarMasivo(): void {
    const filas = this.csvText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [codigo, descripcion, tipo, unidad, precio] = line.split(/[;,\t]/).map((s) => s.trim());
        const tipoValido: TipoInsumo =
          tipo === 'MANO_OBRA' || tipo === 'EQUIPO' ? tipo : 'MATERIAL';
        return {
          codigo: codigo || 'INS-01',
          descripcion: descripcion || 'Insumo importado',
          tipo: tipoValido,
          unidad: unidad || 'UND',
          precioBase: Number(precio) || 1,
        };
      });
    this.api.importarInsumos(filas).subscribe({
      next: (res) => {
        this.showImportModal = false;
        this.cargarInsumos();
        this.toast.show(`Importación completada: ${res.creados} creados, ${res.actualizados} actualizados`);
      },
      error: () => this.toast.show('Error en importación masiva', 'error'),
    });
  }

  abrirModalRubro(): void {
    const nextOrden = (this.selectedVersion?.rubros.length ?? 0) + 1;
    const nextCode = String(nextOrden).padStart(2, '0');
    this.rubroForm.reset({ codigo: nextCode, nombre: '', orden: nextOrden });
    this.showRubroModal = true;
  }

  crearRubro(): void {
    if (!this.selectedVersion) {
      this.toast.show('Primero seleccione o cree una obra en Proyectos', 'error');
      return;
    }
    if (!this.isVersionEditable) {
      this.toast.show('Esta versión está aprobada. Cree una revisión en borrador para agregar rubros', 'error');
      return;
    }
    if (this.rubroForm.invalid) {
      this.rubroForm.markAllAsTouched();
      this.toast.show('Complete código, nombre y orden válido del rubro', 'error');
      return;
    }
    const raw = this.rubroForm.getRawValue();
    this.api
      .crearRubro({
        versionId: this.selectedVersion.id,
        codigo: raw.codigo,
        nombre: raw.nombre,
        orden: Number(raw.orden),
      })
      .subscribe({
        next: () => {
          this.showRubroModal = false;
          this.cargarProyectoData(this.selectedVersion?.id);
          this.toast.show('Rubro agregado al presupuesto');
        },
        error: () => this.toast.show('No se pudo crear el rubro (verifique que esté en Borrador)', 'error'),
      });
  }

  abrirModalItem(rubro: PresupuestoRubroDto): void {
    this.targetRubroId = rubro.id;
    const nextIdx = rubro.items.length + 1;
    const nextCode = `${rubro.codigo}.${String(nextIdx).padStart(2, '0')}`;
    this.itemForm.reset({ codigo: nextCode, descripcion: '', unidad: 'm3', rendimientoDiario: 4 });
    this.showItemModal = true;
  }

  crearItem(): void {
    if (!this.targetRubroId) {
      this.toast.show('Seleccione un rubro antes de agregar una partida', 'error');
      return;
    }
    if (this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      this.toast.show('Complete todos los campos obligatorios de la partida', 'error');
      return;
    }
    const raw = this.itemForm.getRawValue();
    this.api
      .crearItem({
        rubroId: this.targetRubroId,
        codigo: raw.codigo,
        descripcion: raw.descripcion,
        unidad: raw.unidad,
        rendimientoDiario: Number(raw.rendimientoDiario),
      })
      .subscribe({
        next: (item) => {
          this.showItemModal = false;
          this.cargarProyectoData(this.selectedVersion?.id, item.id);
          this.toast.show('Partida constructiva agregada');
        },
        error: () => this.toast.show('No se pudo crear la partida', 'error'),
      });
  }

  agregarFilaComputo(): void {
    this.computosFilas = [
      ...this.computosFilas,
      { elemento: '', veces: 1, largo: 1, altoOAncho: 1, profundidad: 0, vanos: 0 },
    ];
  }

  eliminarFilaComputo(index: number): void {
    this.computosFilas = this.computosFilas.filter((_, i) => i !== index);
  }

  guardarComputos(): void {
    if (!this.selectedItem) {
      this.toast.show('Seleccione una partida en el árbol de rubros', 'error');
      return;
    }
    if (!this.isVersionEditable) {
      this.toast.show('Versión aprobada en solo lectura. Clone una revisión para editar cómputos', 'error');
      return;
    }
    const filasLimpias = this.computosFilas.filter((f) => f.elemento.trim().length > 0);
    if (filasLimpias.length === 0) {
      this.toast.show('Ingrese al menos una fila con nombre de elemento para guardar', 'error');
      return;
    }
    this.api
      .guardarComputos(this.selectedItem.id, {
        esCimientoCorrido: this.esCimientoCorrido,
        filas: filasLimpias.map((f) => ({
          elemento: f.elemento.trim(),
          veces: Number(f.veces),
          largo: Number(f.largo),
          altoOAncho: Number(f.altoOAncho),
          profundidad: f.profundidad > 0 ? Number(f.profundidad) : undefined,
          vanos: Number(f.vanos),
        })),
      })
      .subscribe({
        next: (updated) => {
          this.cargarProyectoData(this.selectedVersion?.id, updated.id);
          this.toast.show(`Cómputo guardado: ${updated.volumenNeto} ${updated.unidad}`);
        },
        error: () => this.toast.show('Error validando cómputos (revise medidas o sección mínima)', 'error'),
      });
  }

  agregarCorteLineal(): void {
    this.cortesLineales = [
      ...this.cortesLineales,
      { materialEtiqueta: 'Perfil / Barra Ø 10mm', diametroMm: 10, longitudPiezaM: 3.0, cantidadPiezas: 4 },
    ];
  }

  eliminarCorteLineal(index: number): void {
    this.cortesLineales = this.cortesLineales.filter((_, i) => i !== index);
  }

  optimizarAcero(): void {
    if (!this.selectedItem) {
      this.toast.show('Seleccione una partida del presupuesto para guardar los cortes', 'error');
      return;
    }
    const payload = this.cortesLineales.map((c) => ({
      diametroMm: Number(c.diametroMm),
      longitudPiezaM: Number(c.longitudPiezaM),
      cantidadPiezas: Number(c.cantidadPiezas),
    }));
    this.api.optimizarCortesAcero(this.selectedItem.id, payload).subscribe({
      next: (res) => {
        this.resultadosCortes = res;
        this.toast.show(`Planilla de cortes calculada sobre barras de ${this.longitudBarraM} m`);
      },
      error: () => this.toast.show('Verifique que las piezas no superen la longitud comercial', 'error'),
    });
  }

  anchoBarraPct(longitudM: number): number {
    const base = this.longitudBarraM > 0 ? this.longitudBarraM : 12;
    return Math.min(100, Math.round((longitudM / base) * 1000) / 10);
  }

  agregarLineaApu(): void {
    const insumo = this.insumos.find((i) => i.id === this.nuevoInsumoApuId);
    if (!insumo) return;
    if (this.lineasApu.some((l) => l.insumoId === insumo.id)) {
      this.toast.show('El insumo ya forma parte del APU', 'error');
      return;
    }
    this.lineasApu = [
      ...this.lineasApu,
      {
        insumoId: insumo.id,
        codigo: insumo.codigo,
        descripcion: insumo.descripcion,
        tipo: insumo.tipo,
        unidad: insumo.unidad,
        precioBase: Number(insumo.precioBase),
        rendimiento: 1,
        factorMerma: insumo.tipo === 'MATERIAL' ? 0.05 : 0,
      },
    ];
  }

  eliminarLineaApu(insumoId: string): void {
    this.lineasApu = this.lineasApu.filter((l) => l.insumoId !== insumoId);
  }

  guardarApu(): void {
    if (!this.selectedItem) {
      this.toast.show('Seleccione una partida antes de guardar su APU', 'error');
      return;
    }
    if (!this.isVersionEditable) {
      this.toast.show('Versión aprobada en solo lectura. Clone una revisión para editar precios', 'error');
      return;
    }
    if (this.lineasApu.length === 0) {
      this.toast.show('Agregue al menos un insumo al análisis de precio unitario', 'error');
      return;
    }
    this.api
      .guardarApu(
        this.selectedItem.id,
        this.lineasApu.map((l) => ({
          insumoId: l.insumoId,
          rendimiento: Number(l.rendimiento),
          factorMerma: Number(l.factorMerma),
        })),
      )
      .subscribe({
        next: (res) => {
          this.cascadaCaboco = res.cascada;
          this.cargarProyectoData(this.selectedVersion?.id, res.item.id);
          this.toast.show(`APU guardado · PU Bs ${res.cascada.precioUnitarioTotal.toFixed(2)}`);
        },
        error: () => this.toast.show('Verifique rendimientos positivos y merma máxima <= 30%', 'error'),
      });
  }

  aprobarVersion(versionId: string): void {
    this.api.aprobarVersion(versionId).subscribe({
      next: () => {
        this.cargarProyectoData(versionId);
        this.toast.show('Versión congelada y aprobada como línea base');
      },
      error: () => this.toast.show('Error al aprobar versión', 'error'),
    });
  }

  clonarVersion(versionId: string): void {
    this.api.clonarVersion(versionId).subscribe({
      next: (nueva) => {
        this.cargarProyectoData(nueva.id);
        this.toast.show(`Nueva revisión v${nueva.numeroVersion} creada en borrador`);
      },
      error: () => this.toast.show('Error al clonar versión', 'error'),
    });
  }

  registrarOrdenCambio(): void {
    if (!this.proyectoId) {
      this.toast.show('Seleccione una obra antes de registrar una orden de cambio', 'error');
      return;
    }
    if (this.ordenForm.invalid) {
      this.ordenForm.markAllAsTouched();
      this.toast.show('Complete código, descripción y monto de la orden de cambio', 'error');
      return;
    }
    const raw = this.ordenForm.getRawValue();
    this.api
      .registrarOrdenCambio({
        proyectoId: this.proyectoId,
        itemId: this.selectedItem?.id,
        codigo: raw.codigo,
        descripcion: raw.descripcion,
        montoAdicional: Number(raw.montoAdicional),
        aprobada: raw.aprobada,
      })
      .subscribe({
        next: (oc) => {
          this.ordenesCambio = [oc, ...this.ordenesCambio];
          this.ordenForm.patchValue({ descripcion: '', montoAdicional: 0 });
          this.toast.show('Orden de cambio registrada en presupuesto vigente');
        },
        error: () => this.toast.show('No se pudo registrar la orden de cambio', 'error'),
      });
  }
}
