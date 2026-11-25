import { RolUsuario } from '@prisma/client';
import { UsuarioSinPassword } from '../usuarios/usuarios.types';

export interface JwtUserClaims {
  id: string;
  email: string;
  rol: RolUsuario;
  proyectosAsignados: string[];
}

export type AuthUser = JwtUserClaims | UsuarioSinPassword;

export interface JwtPayload {
  sub: string;
  email: string;
  rol: RolUsuario;
  proyectosAsignados: string[];
}

export interface AuthenticatedRequest {
  user?: AuthUser;
}
