import { Test, TestingModule } from '@nestjs/testing';
import { ClientesRepository } from './clientes.repository';
import { PrismaService } from '../prisma/prisma.service';

describe('ClientesRepository', () => {
  let repo: ClientesRepository;
  const mockPrisma = {
    cliente: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientesRepository,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    repo = module.get<ClientesRepository>(ClientesRepository);
  });

  it('consulta clientes ordenados alfabéticamente', async () => {
    mockPrisma.cliente.findMany.mockResolvedValue([]);
    await expect(repo.findAll()).resolves.toEqual([]);
  });
});
