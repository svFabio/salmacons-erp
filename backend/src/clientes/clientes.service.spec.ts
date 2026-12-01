import { Test, TestingModule } from '@nestjs/testing';
import { ClientesService } from './clientes.service';
import { ClientesRepository } from '../repositories/clientes.repository';
import {
  ClienteAlreadyExistsError,
  ClienteNotFoundError,
} from '../common/errors/app.error';

describe('ClientesService', () => {
  let service: ClientesService;
  const mockRepo = {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByNitCi: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientesService,
        { provide: ClientesRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<ClientesService>(ClientesService);
  });

  it('crea cliente cuando nitCi es único', async () => {
    mockRepo.findByNitCi.mockResolvedValue(null);
    mockRepo.create.mockResolvedValue({
      id: 'c-1',
      razonSocial: 'Familia Mendoza',
      nitCi: '5544332',
      telefono: '70712345',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const res = await service.create({
      razonSocial: 'Familia Mendoza',
      nitCi: '5544332',
      telefono: '70712345',
    });
    expect(res.razonSocial).toBe('Familia Mendoza');
  });

  it('lanza ClienteAlreadyExistsError si nitCi ya existe', async () => {
    mockRepo.findByNitCi.mockResolvedValue({ id: 'c-1' });
    await expect(
      service.create({ razonSocial: 'X', nitCi: '5544332' }),
    ).rejects.toThrow(ClienteAlreadyExistsError);
  });

  it('lanza ClienteNotFoundError si no existe el id', async () => {
    mockRepo.findById.mockResolvedValue(null);
    await expect(service.findById('missing')).rejects.toThrow(
      ClienteNotFoundError,
    );
  });
});
