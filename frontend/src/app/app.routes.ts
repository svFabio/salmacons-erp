import { Routes } from '@angular/router';
import { LoginComponent } from './features/auth/login/login.component';
import { UnauthorizedComponent } from './features/auth/unauthorized/unauthorized.component';
import { ShellComponent } from './layout/shell/shell.component';
import { ProyectosComponent } from './features/proyectos/proyectos.component';
import { PresupuestosComponent } from './features/presupuestos/presupuestos.component';
import { CronogramaComponent } from './features/cronograma/cronograma.component';
import { AlmacenComponent } from './features/almacen/almacen.component';
import { ManoDeObraComponent } from './features/mano-de-obra/mano-de-obra.component';
import { AvanceCierreComponent } from './features/avance-cierre/avance-cierre.component';
import { GerenciaComponent } from './features/gerencia/gerencia.component';
import { UsuariosComponent } from './features/usuarios/usuarios.component';
import { SincronizacionComponent } from './features/sincronizacion/sincronizacion.component';
import { PortalClienteComponent } from './features/portal-cliente/portal-cliente.component';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'unauthorized', component: UnauthorizedComponent },
  { path: 'portal/:token', component: PortalClienteComponent },
  {
    path: 'app',
    component: ShellComponent,
    canActivate: [roleGuard],
    data: { roles: ['ADMIN', 'GERENTE', 'ALMACENERO', 'CAPATAZ'] },
    children: [
      { path: '', redirectTo: 'proyectos', pathMatch: 'full' },
      { path: 'proyectos', component: ProyectosComponent },
      {
        path: 'presupuestos',
        component: PresupuestosComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE'] },
      },
      {
        path: 'cronograma',
        component: CronogramaComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE', 'CAPATAZ'] },
      },
      {
        path: 'almacen',
        component: AlmacenComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE', 'ALMACENERO'] },
      },
      {
        path: 'mano-de-obra',
        component: ManoDeObraComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE', 'CAPATAZ'] },
      },
      {
        path: 'avance-cierre',
        component: AvanceCierreComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE', 'CAPATAZ'] },
      },
      {
        path: 'gerencia',
        component: GerenciaComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE'] },
      },
      {
        path: 'usuarios',
        component: UsuariosComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE'] },
      },
      {
        path: 'sincronizacion',
        component: SincronizacionComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'GERENTE', 'ALMACENERO', 'CAPATAZ'] },
      },
    ],
  },
  { path: '**', redirectTo: '/login' },
];
