import { Test, TestingModule } from '@nestjs/testing';
import { TipoInsumo } from '@prisma/client';
import { InsumosService } from './insumos.service';
import { InsumosRepository } from './insumos.repository';

describe('InsumosService', () => {
  let service: InsumosService;
  const mockRepo = {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByCodigo: jest.fn(),
    hasHistorial: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    inactivate: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InsumosService,
        { provide: InsumosRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<InsumosService>(InsumosService);
  });

  it('archiva lógicamente en vez de borrar si el insumo posee historial en APU o Kardex', async () => {
    mockRepo.findById.mockResolvedValue({ id: 'ins-1', codigo: 'MAT-001' });
    mockRepo.hasHistorial.mockResolvedValue(true);

    const res = await service.removeOrInactivate('ins-1');
    expect(res.archivado).toBe(true);
    expect(mockRepo.inactivate).toHaveBeenCalledWith('ins-1');
    expect(mockRepo.delete).not.toHaveBeenCalled();
  });

  it('importa catálogo filtrando filas con precio <= 0 y reportando errores', async () => {
    mockRepo.findByCodigo
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'ins-1' });
    const res = await service.importarCatalogo([
      {
        codigo: 'MAT-088',
        descripcion: 'Pintura Látex',
        tipo: TipoInsumo.MATERIAL,
        unidad: 'balde',
        precioBase: 240,
      },
      {
        codigo: 'MAT-001',
        descripcion: 'Cemento IP-30',
        tipo: TipoInsumo.MATERIAL,
        unidad: 'bls',
        precioBase: 49,
      },
      {
        codigo: 'MAT-090',
        descripcion: 'Clavo 2"',
        tipo: TipoInsumo.MATERIAL,
        unidad: 'kg',
        precioBase: -5,
      },
    ]);
    expect(res.creados).toBe(1);
    expect(res.actualizados).toBe(1);
    expect(res.errores).toHaveLength(1);
  });
});
