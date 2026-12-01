import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario } from '@prisma/client';
import { UsuariosService } from './usuarios.service';
import { UsuariosRepository } from './usuarios.repository';
import { AppError } from '../common/errors/app.error';

describe('UsuariosService', () => {
  let service: UsuariosService;
  const mockRepo = {
    findByEmail: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsuariosService,
        { provide: UsuariosRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<UsuariosService>(UsuariosService);
  });

  it('exige al menos una obra asignada cuando el rol es CAPATAZ o ALMACENERO', async () => {
    mockRepo.findByEmail.mockResolvedValue(null);
    await expect(
      service.create({
        email: 'capataz@salmatecons.bo',
        password: 'password123',
        nombreCompleto: 'Juan Pérez',
        rol: RolUsuario.CAPATAZ,
        proyectoIds: [],
      }),
    ).rejects.toThrow(AppError);
  });
});
