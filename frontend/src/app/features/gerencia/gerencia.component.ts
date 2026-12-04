import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { ToastService } from '../../core/services/toast.service';
import { ResumenObraMultiProyecto } from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-gerencia',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './gerencia.component.html',
  styleUrl: './gerencia.component.scss',
})
export class GerenciaComponent implements OnInit {
  private readonly api = inject(SalmateconsApiService);
  private readonly toast = inject(ToastService);

  obras: ResumenObraMultiProyecto[] = [];
  selectedObra: ResumenObraMultiProyecto | null = null;
  busquedaObra = '';
  incluirHistoricas = false;
  showPortalModal = false;
  diasVigencia = 30;
  tokenGenerado = '';

  ngOnInit(): void {
    this.cargar();
  }

  get totalRopAlertas(): number {
    return this.obras.reduce((acc, o) => acc + o.alertasRop, 0);
  }

  get totalContratosRojo(): number {
    return this.obras.reduce((acc, o) => acc + o.contratosEnRojo, 0);
  }

  get filteredObras(): ResumenObraMultiProyecto[] {
    const q = this.busquedaObra.trim().toLowerCase();
    if (!q) return this.obras;
    return this.obras.filter((o) => o.nombre.toLowerCase().includes(q));
  }

  cargar(): void {
    this.api.panelMultiProyecto(this.incluirHistoricas).subscribe({
      next: (list) => {
        this.obras = list;
        if (list.length > 0) {
          this.selectedObra =
            list.find((o) => o.id === this.selectedObra?.id) ?? list[0];
        } else {
          this.selectedObra = null;
        }
      },
    });
  }

  curvaPath(serie: 'pv' | 'ev' | 'ac'): string {
    const o = this.selectedObra;
    if (!o) return 'M 20 150 L 380 150';
    const maxVal = Math.max(o.evm.pv, o.evm.ev, o.evm.ac, 1);
    const target = o.evm[serie];
    const yEnd = 155 - Math.round((target / maxVal) * 125);
    const yMid1 = 155 - Math.round((target / maxVal) * 35);
    const yMid2 = 155 - Math.round((target / maxVal) * 85);
    return `M 25 155 C 120 ${yMid1}, 240 ${yMid2}, 380 ${yEnd}`;
  }

  abrirModalPortal(obra: ResumenObraMultiProyecto): void {
    this.selectedObra = obra;
    this.tokenGenerado = '';
    this.showPortalModal = true;
  }

  generarEnlace(): void {
    if (!this.selectedObra) return;
    this.api.generarEnlaceCliente(this.selectedObra.id, Number(this.diasVigencia)).subscribe({
      next: (res) => {
        this.tokenGenerado = res.token;
        this.toast.show('Enlace seguro del Portal del Cliente generado');
      },
      error: () => this.toast.show('Error generando enlace', 'error'),
    });
  }

  revocarEnlaces(proyectoId: string): void {
    this.api.revocarEnlaceCliente(proyectoId).subscribe({
      next: () => {
        this.tokenGenerado = '';
        this.toast.show('Enlaces públicos de esta obra revocados');
      },
      error: () => this.toast.show('Error revocando enlaces', 'error'),
    });
  }

  badgeEvm(estado: ResumenObraMultiProyecto['evm']['estadoGeneral']): string {
    if (estado === 'SALUDABLE') return 'b-green';
    if (estado === 'ATENCION') return 'b-amber';
    return 'b-red';
  }
}
