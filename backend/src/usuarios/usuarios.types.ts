import { RolUsuario, Usuario } from '@prisma/client';

export interface UsuarioSinPassword {
  id: string;
  email: string;
  nombreCompleto: string;
  rol: RolUsuario;
  activo: boolean;
  intentosFallidos: number;
  bloqueadoHasta: Date | null;
  createdAt: Date;
  updatedAt: Date;
  proyectosAsignados?: string[];
}

export type UsuarioConAsignaciones = Usuario & {
  asignaciones?: { proyectoId: string }[];
};

export function sinPassword(
  usuario: UsuarioConAsignaciones,
): UsuarioSinPassword {
  return {
    id: usuario.id,
    email: usuario.email,
    nombreCompleto: usuario.nombreCompleto,
    rol: usuario.rol,
    activo: usuario.activo,
    intentosFallidos: usuario.intentosFallidos,
    bloqueadoHasta: usuario.bloqueadoHasta,
    createdAt: usuario.createdAt,
    updatedAt: usuario.updatedAt,
    ...(usuario.asignaciones
      ? { proyectosAsignados: usuario.asignaciones.map((a) => a.proyectoId) }
      : {}),
  };
}
