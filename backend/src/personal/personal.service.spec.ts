import { Test, TestingModule } from '@nestjs/testing';
import { PeriodicidadPago } from '@prisma/client';
import { PersonalService } from './personal.service';
import { PersonalRepository } from './personal.repository';
import { AppError } from '../common/errors/app.error';

describe('PersonalService', () => {
  let service: PersonalService;
  const mockRepo = {
    findTrabajadores: jest.fn(),
    createTrabajador: jest.fn(),
    upsertAsistencias: jest.fn(),
    createAnticipo: jest.fn(),
    findDatosPlanilla: jest.fn(),
    createPlanilla: jest.fn(),
    findContratosDestajo: jest.fn(),
    findContratoDestajoById: jest.fn(),
    createContratoDestajo: jest.fn(),
    createAvanceDestajo: jest.fn(),
    liberarGarantia: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PersonalService,
        { provide: PersonalRepository, useValue: mockRepo },
      ],
    }).compile();
    service = module.get<PersonalService>(PersonalService);
  });

  it('bloquea la planilla si los anticipos exceden el monto bruto ganado', async () => {
    mockRepo.findDatosPlanilla.mockResolvedValue({
      asistencias: [
        {
          trabajadorId: 't-1',
          fraccion: 1,
          trabajador: { nombreCompleto: 'Juan Mamani', jornalDiario: 180 },
        },
      ],
      anticipos: [{ trabajadorId: 't-1', monto: 500 }],
    });

    await expect(
      service.generarPlanilla({
        proyectoId: 'p-1',
        periodicidad: PeriodicidadPago.SEMANAL,
        fechaInicio: '2026-04-06',
        fechaFin: '2026-04-11',
      }),
    ).rejects.toThrow(AppError);
  });
});
