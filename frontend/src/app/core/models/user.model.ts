export type UserRole = 'ADMIN' | 'GERENTE' | 'ALMACENERO' | 'CAPATAZ';

export interface User {
  id: string;
  email: string;
  nombreCompleto: string;
  rol: UserRole;
  activo: boolean;
  proyectosAsignados?: string[];
}

export interface AuthResponse {
  access_token: string;
  user?: User;
}

export interface LoginCredentials {
  email: string;
  password: string;
}
