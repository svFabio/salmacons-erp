import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario, TipoPrecedencia } from '@prisma/client';
import { CronogramaService } from './cronograma.service';
import { CronogramaRepository } from './cronograma.repository';
import { AccesoObraDenegadoError, AppError } from '../common/errors/app.error';

describe('CronogramaService', () => {
  let service: CronogramaService;
  const mockTxStore = {
    findActividadesMinByProyecto: jest.fn(),
    findPrecedenciasByProyecto: jest.fn(),
    insertPrecedencia: jest.fn(),
  };

  const mockRepo = {
    findActividadesByProyecto: jest.fn(),
    findActividadById: jest.fn(),
    findPrecedenciasByProyecto: jest.fn(),
    createActividad: jest.fn(),
    findItemProyectoId: jest.fn(),
    updateCuadrillaYDuracion: jest.fn(),
    runSerializable: jest.fn(
      (work: (store: typeof mockTxStore) => Promise<unknown>) =>
        work(mockTxStore),
    ),
    deletePrecedencia: jest.fn(),
    saveTiemposCalculados: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CronogramaService,
        { provide: CronogramaRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<CronogramaService>(CronogramaService);
  });

  it('rechaza agregar una precedencia si produce un ciclo en la red', async () => {
    mockRepo.findActividadById
      .mockResolvedValueOnce({ id: 'B', proyectoId: 'p-1', duracionDias: 4 })
      .mockResolvedValueOnce({ id: 'A', proyectoId: 'p-1', duracionDias: 3 });
    mockTxStore.findActividadesMinByProyecto.mockResolvedValue([
      { id: 'A', duracionDias: 3 },
      { id: 'B', duracionDias: 4 },
    ]);
    mockTxStore.findPrecedenciasByProyecto.mockResolvedValue([
      {
        predecesoraId: 'A',
        sucesoraId: 'B',
        tipo: TipoPrecedencia.FS,
        lagDias: 0,
      },
    ]);

    await expect(
      service.agregarPrecedencia(
        {
          predecesoraId: 'B',
          sucesoraId: 'A',
          tipo: TipoPrecedencia.FS,
          lagDias: 0,
        },
        {
          id: 'u-ger',
          email: 'ger@salma.bo',
          rol: RolUsuario.GERENTE,
          proyectosAsignados: ['p-1'],
        },
      ),
    ).rejects.toThrow(AppError);
    expect(mockTxStore.insertPrecedencia).not.toHaveBeenCalled();
  });

  it('bloquea acceso RLS cuando un capataz consulta un proyecto ajeno', async () => {
    await expect(
      service.obtenerProyecto('p-ajeno', {
        id: 'u-cap',
        email: 'cap@salma.bo',
        rol: RolUsuario.CAPATAZ,
        proyectosAsignados: ['p-propio'],
      }),
    ).rejects.toThrow(AccesoObraDenegadoError);
  });
});
