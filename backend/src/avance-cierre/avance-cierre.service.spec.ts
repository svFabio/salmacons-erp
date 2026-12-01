import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario, TipoRecepcion } from '@prisma/client';
import { AvanceCierreService } from './avance-cierre.service';
import { AvanceCierreRepository } from './avance-cierre.repository';
import { AppError } from '../common/errors/app.error';

describe('AvanceCierreService', () => {
  let service: AvanceCierreService;
  const mockRepo = {
    findItemConAvances: jest.fn(),
    findAvanceById: jest.fn(),
    createAvanceConFotos: jest.fn(),
    findAvancesSinCertificar: jest.fn(),
    findPresupuestoTotalAprobado: jest.fn(),
    findTotalEjecutadoProyecto: jest.fn(),
    emitirCertificado: jest.fn(),
    findActasProyecto: jest.fn(),
    upsertActaYActualizarObra: jest.fn(),
    findAdicionalesAprobados: jest.fn(),
    upsertLiquidacionFinal: jest.fn(),
    findActaPorTipo: jest.fn(),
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
        AvanceCierreService,
        { provide: AvanceCierreRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<AvanceCierreService>(AvanceCierreService);
  });

  it('impide sobre-ejecución física mayor al volumen neto del ítem', async () => {
    mockRepo.findAvanceById.mockResolvedValue(null);
    mockRepo.findItemConAvances.mockResolvedValue({
      id: 'it-1',
      volumenNeto: 10,
      precioUnitario: 100,
      rubro: { version: { proyectoId: 'p-1' } },
      avances: [{ cantidadEjecutada: 8 }],
    });

    await expect(
      service.registrarAvance(
        {
          id: 'av-1',
          itemId: 'it-1',
          fecha: '2026-04-12',
          cantidadEjecutada: 3,
        },
        gerente,
      ),
    ).rejects.toThrow(AppError);
  });

  it('bloquea Acta Definitiva si la Provisional tiene observaciones abiertas', async () => {
    mockRepo.findActaPorTipo.mockResolvedValue({
      id: 'acta-1',
      observaciones: [
        { descripcion: 'Pintura', responsable: 'Juan', subsanada: false },
      ],
    });

    await expect(
      service.registrarActa({
        proyectoId: 'p-1',
        tipo: TipoRecepcion.DEFINITIVA,
        fechaActa: '2026-07-20',
        observaciones: [],
      }),
    ).rejects.toThrow(AppError);
  });
});
