import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario } from '@prisma/client';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthUser } from './auth.types';

describe('AuthController', () => {
  let controller: AuthController;
  const mockAuthService = {
    login: jest.fn((user: AuthUser) => ({ access_token: 'tok', user })),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();
    controller = module.get<AuthController>(AuthController);
  });

  it('emite token en login y expone perfil en me', () => {
    const user: AuthUser = {
      id: 'u-1',
      email: 'gerente@salmatecons.bo',
      nombreCompleto: 'Ing. Salguero',
      rol: RolUsuario.GERENTE,
      activo: true,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      proyectosAsignados: [],
    };
    const res = controller.login({ email: user.email, password: 'x' }, user);
    expect(res.access_token).toBe('tok');
    expect(controller.me(user)).toEqual(user);
  });
});
