import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario } from '@prisma/client';
import { UsuariosRepository } from './usuarios.repository';
import { PrismaService } from '../prisma/prisma.service';

describe('UsuariosRepository', () => {
  let repo: UsuariosRepository;
  const mockPrisma = {
    usuario: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsuariosRepository,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    repo = module.get<UsuariosRepository>(UsuariosRepository);
  });

  it('crea un usuario con nombreCompleto y asignaciones de obra', async () => {
    mockPrisma.usuario.create.mockResolvedValue({
      id: 'u-1',
      asignaciones: [],
    });
    await repo.create(
      {
        email: 'capataz@salmatecons.bo',
        passwordHash: 'hash',
        nombreCompleto: 'Juan Pérez',
        rol: RolUsuario.CAPATAZ,
      },
      ['p-1'],
    );
    expect(mockPrisma.usuario.create).toHaveBeenCalled();
  });
});
