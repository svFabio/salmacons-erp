import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div style="min-height: 100vh; display: grid; place-items: center; padding: 24px;">
      <div class="card" style="max-width: 420px; width: 100%; padding: 28px; text-align: center;">
        <span class="badge b-red">403 · Acceso Restringido</span>
        <h1 class="page-title" style="margin-top: 12px;">Acceso Denegado</h1>
        <p class="page-sub" style="margin-top: 6px; margin-bottom: 18px;">
          Tu cuenta no tiene permisos para acceder a esta sección del sistema.
        </p>
        <a routerLink="/app/proyectos" class="btn btn-primary" style="text-decoration: none;">
          Volver a Mis Obras
        </a>
      </div>
    </div>
  `,
})
export class UnauthorizedComponent {}
