import { Test, TestingModule } from '@nestjs/testing';
import { EstadoPresupuesto } from '@prisma/client';
import { PresupuestosService } from './presupuestos.service';
import { PresupuestosRepository } from './presupuestos.repository';
import { AppError } from '../common/errors/app.error';

describe('PresupuestosService', () => {
  let service: PresupuestosService;
  const mockRepo = {
    findVersionesByProyecto: jest.fn(),
    findVersionById: jest.fn(),
    findRubroConVersion: jest.fn(),
    findItemConApu: jest.fn(),
    findInsumosByIds: jest.fn(),
    createRubro: jest.fn(),
    createItem: jest.fn(),
    updateComputos: jest.fn(),
    replaceApu: jest.fn(),
    updateMontoTotalVersion: jest.fn(),
    findMaxNumeroVersion: jest.fn(),
    transicionarVersionAprobada: jest.fn(),
    clonarVersion: jest.fn(),
    saveCortesAcero: jest.fn(),
    createOrdenCambio: jest.fn(),
    findOrdenesCambio: jest.fn(),
    findItemsConApuPorVersion: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PresupuestosService,
        { provide: PresupuestosRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<PresupuestosService>(PresupuestosService);
  });

  it('impide modificar cómputos sobre una versión de presupuesto APROBADA', async () => {
    mockRepo.findItemConApu.mockResolvedValue({
      id: 'it-1',
      rubro: { version: { estado: EstadoPresupuesto.APROBADA } },
    });
    await expect(
      service.guardarComputos('it-1', {
        esCimientoCorrido: false,
        filas: [
          { elemento: 'Eje A', veces: 1, largo: 10, altoOAncho: 3, vanos: 2 },
        ],
      }),
    ).rejects.toThrow(AppError);
  });

  it('rechaza cimiento corrido con dimensiones inferiores a 0.40 x 0.60 m', async () => {
    mockRepo.findItemConApu.mockResolvedValue({
      id: 'it-1',
      rubro: {
        versionId: 'v-1',
        version: { estado: EstadoPresupuesto.BORRADOR },
      },
    });
    await expect(
      service.guardarComputos('it-1', {
        esCimientoCorrido: true,
        filas: [
          {
            elemento: 'Cimiento',
            veces: 1,
            largo: 10,
            altoOAncho: 0.35,
            profundidad: 0.6,
            vanos: 0,
          },
        ],
      }),
    ).rejects.toThrow(AppError);
  });

  it('impide crear ítems u optimizar acero sobre versiones congeladas', async () => {
    mockRepo.findRubroConVersion.mockResolvedValue({
      id: 'rub-1',
      version: { estado: EstadoPresupuesto.APROBADA },
    });
    await expect(
      service.crearItem({
        rubroId: 'rub-1',
        codigo: '01.02',
        descripcion: 'Columna',
        unidad: 'm3',
      }),
    ).rejects.toThrow(AppError);

    mockRepo.findItemConApu.mockResolvedValue({
      id: 'it-1',
      rubro: { version: { estado: EstadoPresupuesto.HISTORICA } },
    });
    await expect(
      service.optimizarAcero('it-1', {
        cortes: [{ diametroMm: 12, longitudPiezaM: 4, cantidadPiezas: 3 }],
      }),
    ).rejects.toThrow(AppError);

    mockRepo.findVersionById.mockResolvedValue({
      id: 'v-1',
      proyectoId: 'p-1',
      estado: EstadoPresupuesto.HISTORICA,
    });
    await expect(service.aprobarVersion('v-1')).rejects.toThrow(AppError);
  });
});
