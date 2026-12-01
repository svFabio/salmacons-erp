import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { SalmateconsApiService } from '../../core/services/salmatecons-api.service';
import { PortalClientePublico } from '../../core/models/salmatecons.models';

@Component({
  selector: 'app-portal-cliente',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './portal-cliente.component.html',
  styleUrl: './portal-cliente.component.scss',
})
export class PortalClienteComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(SalmateconsApiService);

  portal: PortalClientePublico | null = null;
  error = '';
  loading = true;

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!token) {
      this.error = 'Token de acceso no válido.';
      this.loading = false;
      return;
    }

    this.api.obtenerPortalPublico(token).subscribe({
      next: (data) => {
        this.portal = data;
        this.loading = false;
      },
      error: () => {
        this.error = 'Este enlace expiró o fue revocado por la gerencia.';
        this.loading = false;
      },
    });
  }

  etapaActiva(umbralPct: number): boolean {
    return (this.portal?.avanceGlobalPct ?? 0) >= umbralPct;
  }
}
