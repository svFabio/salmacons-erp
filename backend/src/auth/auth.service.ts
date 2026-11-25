import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsuariosService } from '../usuarios/usuarios.service';
import { UsuariosRepository } from '../usuarios/usuarios.repository';
import { sinPassword } from '../usuarios/usuarios.types';
import { CuentaBloqueadaError } from '../common/errors/app.error';
import { AuthUser, JwtPayload } from './auth.types';

const MAX_INTENTOS_FALLIDOS = 5;
const MINUTOS_BLOQUEO = 5;
const MS_POR_MINUTO = 60_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly usuariosRepository: UsuariosRepository,
    private readonly jwtService: JwtService,
  ) {}

  async validateUser(email: string, pass: string): Promise<AuthUser | null> {
    const user = await this.usuariosService.findByEmailForAuth(email);
    if (!user || !user.activo) {
      return null;
    }

    if (user.bloqueadoHasta && user.bloqueadoHasta > new Date()) {
      throw new CuentaBloqueadaError();
    }

    const passwordValida = await bcrypt.compare(pass, user.passwordHash);
    if (!passwordValida) {
      const nuevosIntentos = user.intentosFallidos + 1;
      const bloqueadoHasta =
        nuevosIntentos >= MAX_INTENTOS_FALLIDOS
          ? new Date(Date.now() + MINUTOS_BLOQUEO * MS_POR_MINUTO)
          : null;
      await this.usuariosRepository.registrarIntentoFallido(
        user.id,
        nuevosIntentos,
        bloqueadoHasta,
      );
      if (bloqueadoHasta) {
        throw new CuentaBloqueadaError();
      }
      return null;
    }

    if (user.intentosFallidos > 0 || user.bloqueadoHasta) {
      await this.usuariosRepository.reiniciarIntentos(user.id);
    }

    return sinPassword(user);
  }

  login(user: AuthUser): { access_token: string; user: AuthUser } {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      rol: user.rol,
      proyectosAsignados: user.proyectosAsignados ?? [],
    };
    return {
      access_token: this.jwtService.sign(payload),
      user,
    };
  }
}
