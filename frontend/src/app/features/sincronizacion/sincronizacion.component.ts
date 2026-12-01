import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { map } from 'rxjs';
import { OutboxService } from '../../core/services/outbox.service';
import { ToastService } from '../../core/services/toast.service';
import { OutboxEntry } from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-sincronizacion',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sincronizacion.component.html',
  styleUrl: './sincronizacion.component.scss',
})
export class SincronizacionComponent {
  public readonly outbox = inject(OutboxService);
  private readonly toast = inject(ToastService);

  syncing = false;
  ultimoResumen: { sincronizados: number; conflictos: number } | null = null;

  readonly stats$ = this.outbox.items$.pipe(
    map((items) => {
      const total = items.length;
      const sincronizados = items.filter((i) => i.estado === 'SINCRONIZADO').length;
      const pendientes = items.filter((i) => i.estado === 'PENDIENTE').length;
      const conflictos = items.filter((i) => i.estado === 'CONFLICTO').length;
      const pct = total > 0 ? Math.round((sincronizados / total) * 100) : 100;
      return { total, sincronizados, pendientes, conflictos, pct };
    }),
  );

  badgeClass(estado: OutboxEntry['estado']): string {
    if (estado === 'SINCRONIZADO') return 'b-green';
    if (estado === 'CONFLICTO') return 'b-red';
    return 'b-amber';
  }

  async sincronizarAhora(): Promise<void> {
    if (this.syncing) return;
    this.syncing = true;
    try {
      const res = await this.outbox.sincronizarPendientes();
      this.ultimoResumen = res;
      if (res.conflictos > 0) {
        this.toast.show(
          `Sincronizados ${res.sincronizados}, con ${res.conflictos} conflicto(s)`,
          'error',
        );
      } else {
        this.toast.show(`Sincronización completada (${res.sincronizados} registros)`);
      }
    } finally {
      this.syncing = false;
    }
  }
}
