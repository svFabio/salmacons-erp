import { Test, TestingModule } from '@nestjs/testing';
import { ClientesController } from './clientes.controller';
import { ClientesService } from './clientes.service';

describe('ClientesController', () => {
  let controller: ClientesController;
  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClientesController],
      providers: [{ provide: ClientesService, useValue: mockService }],
    }).compile();
    controller = module.get<ClientesController>(ClientesController);
  });

  it('delega findAll al servicio', async () => {
    mockService.findAll.mockResolvedValue([]);
    await expect(controller.findAll()).resolves.toEqual([]);
  });
});
