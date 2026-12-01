import { Test, TestingModule } from '@nestjs/testing';
import { RolUsuario } from '@prisma/client';
import { GerenciaPortalService } from './gerencia-portal.service';
import { GerenciaPortalRepository } from './gerencia-portal.repository';
import { AlmacenService } from '../almacen/almacen.service';
import { PersonalService } from '../personal/personal.service';
import { AvanceCierreService } from '../avance-cierre/avance-cierre.service';
import { AppError } from '../common/errors/app.error';
import { TipoOperacionOutbox } from './dto/gerencia-portal.dto';

describe('GerenciaPortalService', () => {
  let service: GerenciaPortalService;
  const mockRepo = {
    findCarteraActivaKpis: jest.fn(),
    createEnlaceCliente: jest.fn(),
    revocarEnlaces: jest.fn(),
    findPortalPorTokenHash: jest.fn(),
  };
  const mockAlmacen = { registrarMovimiento: jest.fn() };
  const mockPersonal = {
    registrarAsistencias: jest.fn(),
    certificarAvanceDestajo: jest.fn(),
  };
  const mockAvance = { registrarAvance: jest.fn() };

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
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GerenciaPortalService,
        { provide: GerenciaPortalRepository, useValue: mockRepo },
        { provide: AlmacenService, useValue: mockAlmacen },
        { provide: PersonalService, useValue: mockPersonal },
        { provide: AvanceCierreService, useValue: mockAvance },
      ],
    }).compile();
    service = module.get<GerenciaPortalService>(GerenciaPortalService);
  });

  it('procesa la cola Outbox en orden FIFO aislando conflictos sin detener el lote', async () => {
    mockPersonal.registrarAsistencias.mockResolvedValue([]);
    mockAlmacen.registrarMovimiento.mockRejectedValue(
      new AppError('Stock insuficiente', 400, 'ERR'),
    );

    const res = await service.procesarOutbox(
      [
        {
          clientUuid: 'uuid-1',
          tipo: TipoOperacionOutbox.ASISTENCIA_JORNAL,
          payload: {},
        },
        {
          clientUuid: 'uuid-2',
          tipo: TipoOperacionOutbox.MOVIMIENTO_ALMACEN,
          payload: {},
        },
      ],
      capataz,
    );

    expect(res[0].estado).toBe('SINCRONIZADO');
    expect(res[1].estado).toBe('CONFLICTO');
    expect(res[1].detalle).toContain('Stock insuficiente');
  });

  it('rechaza enlaces de Portal Cliente expirados o revocados', async () => {
    mockRepo.findPortalPorTokenHash.mockResolvedValue({
      activo: false,
      expiraEn: null,
      portal: {},
    });
    await expect(service.obtenerPortalPublico('token-viejo')).rejects.toThrow(
      AppError,
    );
  });
});
