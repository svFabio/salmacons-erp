import { RolUsuario } from '@prisma/client';
import { AuthUser } from '../../auth/auth.types';
import { AccesoObraDenegadoError } from '../errors/app.error';

/** Verifica en servidor que el usuario autenticado tenga acceso al frente de obra indicado. */
export function assertAccesoProyecto(user: AuthUser, proyectoId: string): void {
  if (user.rol === RolUsuario.ADMIN || user.rol === RolUsuario.GERENTE) {
    return;
  }
  const asignados = user.proyectosAsignados ?? [];
  if (!asignados.includes(proyectoId)) {
    throw new AccesoObraDenegadoError(proyectoId);
  }
}
