import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { RolUsuario } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { UsuariosRepository } from '../usuarios/usuarios.repository';
import { CuentaBloqueadaError } from '../common/errors/app.error';

jest.mock('bcryptjs');

describe('AuthService', () => {
  let service: AuthService;
  const mockUsuariosService = { findByEmailForAuth: jest.fn() };
  const mockUsuariosRepository = {
    registrarIntentoFallido: jest.fn(),
    reiniciarIntentos: jest.fn(),
  };
  const mockJwtService = { sign: jest.fn().mockReturnValue('jwt-token') };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsuariosService, useValue: mockUsuariosService },
        { provide: UsuariosRepository, useValue: mockUsuariosRepository },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('valida credenciales y retorna usuario con proyectosAsignados', async () => {
    mockUsuariosService.findByEmailForAuth.mockResolvedValue({
      id: 'u-1',
      email: 'capataz@salmatecons.bo',
      passwordHash: 'hashed',
      nombreCompleto: 'Juan Pérez',
      rol: RolUsuario.CAPATAZ,
      activo: true,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      asignaciones: [{ proyectoId: 'p-1' }],
    });
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const res = await service.validateUser(
      'capataz@salmatecons.bo',
      'secret123',
    );
    expect(res?.proyectosAsignados).toEqual(['p-1']);
  });

  it('bloquea la cuenta tras 5 intentos fallidos consecutivos', async () => {
    mockUsuariosService.findByEmailForAuth.mockResolvedValue({
      id: 'u-1',
      email: 'capataz@salmatecons.bo',
      passwordHash: 'hashed',
      nombreCompleto: 'Juan Pérez',
      rol: RolUsuario.CAPATAZ,
      activo: true,
      intentosFallidos: 4,
      bloqueadoHasta: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      service.validateUser('capataz@salmatecons.bo', 'wrong'),
    ).rejects.toThrow(CuentaBloqueadaError);
    expect(mockUsuariosRepository.registrarIntentoFallido).toHaveBeenCalledWith(
      'u-1',
      5,
      expect.any(Date),
    );
  });
});
