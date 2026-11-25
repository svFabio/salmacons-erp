import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario } from '@prisma/client';
import { ProyectosService } from './proyectos.service';
import { ProyectosRepository } from './proyectos.repository';
import { AccesoObraDenegadoError } from '../common/errors/app.error';

describe('ProyectosService', () => {
  let service: ProyectosService;
  const mockRepo = {
    findAll: jest.fn(),
    findById: jest.fn(),
    createWithInitialVersion: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProyectosService,
        { provide: ProyectosRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<ProyectosService>(ProyectosService);
  });

  it('filtra proyectos asignados para Capataz y bloquea acceso a obras ajenas (RLS)', async () => {
    const capataz = {
      id: 'u-2',
      email: 'capataz@salma.bo',
      nombreCompleto: 'Juan Pérez',
      rol: RolUsuario.CAPATAZ,
      activo: true,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      proyectosAsignados: ['obra-1'],
    };
    mockRepo.findAll.mockResolvedValue([]);
    await service.findAllForUser(capataz);
    expect(mockRepo.findAll).toHaveBeenCalledWith(['obra-1']);

    await expect(
      service.findByIdForUser('obra-ajena', capataz),
    ).rejects.toThrow(AccesoObraDenegadoError);
  });
});
