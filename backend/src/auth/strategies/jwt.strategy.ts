import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppError } from '../../common/errors/app.error';
import { JwtPayload, JwtUserClaims } from '../auth.types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly configService: ConfigService) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new AppError(
        'JWT_SECRET is not defined',
        500,
        'CONFIG_JWT_SECRET_MISSING',
      );
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  validate(payload: JwtPayload): JwtUserClaims {
    return {
      id: payload.sub,
      email: payload.email,
      rol: payload.rol,
      proyectosAsignados: payload.proyectosAsignados ?? [],
    };
  }
}
