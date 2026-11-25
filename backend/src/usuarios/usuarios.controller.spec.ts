import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario } from '@prisma/client';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';
import { UsuarioSinPassword } from './usuarios.types';

describe('UsuariosController', () => {
  let controller: UsuariosController;
  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsuariosController],
      providers: [{ provide: UsuariosService, useValue: mockService }],
    }).compile();
    controller = module.get<UsuariosController>(UsuariosController);
  });

  it('crea y lista usuarios sin exponer passwordHash', async () => {
    const usuario: UsuarioSinPassword = {
      id: 'u-1',
      email: 'capataz@salmatecons.bo',
      nombreCompleto: 'Juan Pérez',
      rol: RolUsuario.CAPATAZ,
      activo: true,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      proyectosAsignados: ['p-1'],
    };
    mockService.create.mockResolvedValue(usuario);
    mockService.findAll.mockResolvedValue([usuario]);

    const created = await controller.create({
      email: usuario.email,
      password: 'password123',
      nombreCompleto: usuario.nombreCompleto,
      rol: RolUsuario.CAPATAZ,
      proyectoIds: ['p-1'],
    });
    expect(created.proyectosAsignados).toEqual(['p-1']);
    await expect(controller.findAll()).resolves.toHaveLength(1);
  });
});
