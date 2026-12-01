import { Test, TestingModule } from '@nestjs/testing';
import { EstadoObra, RolUsuario, TipoMovimiento } from '@prisma/client';
import { AlmacenService } from './almacen.service';
import { AlmacenRepository } from './almacen.repository';
import { PresupuestosService } from '../presupuestos/presupuestos.service';
import { AppError } from '../common/errors/app.error';

describe('AlmacenService', () => {
  let service: AlmacenService;
  const mockRepo = {
    findKardexByProyecto: jest.fn(),
    findMovimientoById: jest.fn(),
    findEstadoProyecto: jest.fn(),
    registrarMovimientoAtomico: jest.fn(),
    findConsumoRealPorInsumo: jest.fn(),
  };
  const mockPresupuestos = {
    listarVersiones: jest.fn(),
    explosionInsumos: jest.fn(),
  };

  const gerente = {
    id: 'u-1',
    email: 'g@salma.bo',
    nombreCompleto: 'Gerente',
    rol: RolUsuario.GERENTE,
    activo: true,
    intentosFallidos: 0,
    bloqueadoHasta: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlmacenService,
        { provide: AlmacenRepository, useValue: mockRepo },
        { provide: PresupuestosService, useValue: mockPresupuestos },
      ],
    }).compile();
    service = module.get<AlmacenService>(AlmacenService);
  });

  it('prohíbe emitir egreso sin partida constructiva imputada', async () => {
    mockRepo.findMovimientoById.mockResolvedValue(null);
    await expect(
      service.registrarMovimiento(
        {
          id: 'mov-1',
          proyectoId: 'p-1',
          insumoId: 'ins-1',
          tipo: TipoMovimiento.EGRESO,
          cantidad: 10,
        },
        gerente,
      ),
    ).rejects.toThrow(AppError);
  });

  it('prohíbe reasignar remanentes desde una obra que sigue EN_EJECUCION', async () => {
    mockRepo.findMovimientoById.mockResolvedValue(null);
    mockRepo.findEstadoProyecto.mockResolvedValue(EstadoObra.EN_EJECUCION);
    await expect(
      service.registrarMovimiento(
        {
          id: 'mov-2',
          proyectoId: 'p-2',
          proyectoOrigenId: 'p-1',
          insumoId: 'ins-1',
          tipo: TipoMovimiento.REMANENTE,
          cantidad: 50,
          costoUnitario: 1,
        },
        gerente,
      ),
    ).rejects.toThrow(AppError);
  });
});
