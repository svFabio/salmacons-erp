export class AppError extends Error {
  constructor(
    public readonly message: string,
    public readonly statusCode: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class UsuarioNotFoundError extends AppError {
  constructor(identifier: string) {
    super(`Usuario ${identifier} no encontrado`, 404, 'USUARIO_NOT_FOUND');
  }
}

export class UsuarioAlreadyExistsError extends AppError {
  constructor(email: string) {
    super(`Email ${email} ya registrado`, 409, 'USUARIO_ALREADY_EXISTS');
  }
}

export class CuentaBloqueadaError extends AppError {
  constructor() {
    super(
      'Cuenta bloqueada temporalmente por seguridad tras múltiples intentos fallidos',
      429,
      'CUENTA_BLOQUEADA',
    );
  }
}

export class ClienteNotFoundError extends AppError {
  constructor(id: string) {
    super(`Cliente con ID ${id} no encontrado`, 404, 'CLIENTE_NOT_FOUND');
  }
}

export class ClienteAlreadyExistsError extends AppError {
  constructor(nitCi: string) {
    super(
      `Cliente con NIT/CI ${nitCi} ya existe`,
      409,
      'CLIENTE_ALREADY_EXISTS',
    );
  }
}

export class ProyectoNotFoundError extends AppError {
  constructor(id: string) {
    super(`Proyecto con ID ${id} no encontrado`, 404, 'PROYECTO_NOT_FOUND');
  }
}

export class AccesoObraDenegadoError extends AppError {
  constructor(proyectoId: string) {
    super(
      `No tiene permisos asignados para acceder a la obra ${proyectoId}`,
      403,
      'ACCESO_OBRA_DENEGADO',
    );
  }
}
