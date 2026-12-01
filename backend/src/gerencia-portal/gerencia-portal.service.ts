import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { AuthUser } from '../auth/auth.types';
import { AppError } from '../common/errors/app.error';
import { calcularMetricasEvm, EvmOutput } from '../domain/evm.engine';
import { AlmacenService } from '../almacen/almacen.service';
import { RegistrarMovimientoAlmacenDto } from '../almacen/dto/almacen.dto';
import { PersonalService } from '../personal/personal.service';
import {
  CertificarDestajoDto,
  RegistrarAsistenciasDto,
} from '../personal/dto/personal.dto';
import { AvanceCierreService } from '../avance-cierre/avance-cierre.service';
import { RegistrarAvanceItemDto } from '../avance-cierre/dto/avance-cierre.dto';
import {
  GerenciaPortalRepository,
  type PortalClientePublicoDto,
} from './gerencia-portal.repository';

export type { PortalClientePublicoDto };
import {
  GenerarEnlaceClienteDto,
  OperacionOutboxDto,
  TipoOperacionOutbox,
} from './dto/gerencia-portal.dto';

const MS_POR_DIA = 86_400_000;

export interface OutboxSyncResultItem {
  clientUuid: string;
  estado: 'SINCRONIZADO' | 'CONFLICTO';
  detalle?: string;
}

export interface ResumenObraMultiProyecto {
  id: string;
  nombre: string;
  estado: string;
  alertasRop: number;
  contratosEnRojo: number;
  evm: EvmOutput;
}

@Injectable()
export class GerenciaPortalService {
  constructor(
    private readonly repo: GerenciaPortalRepository,
    private readonly almacenService: AlmacenService,
    private readonly personalService: PersonalService,
    private readonly avanceService: AvanceCierreService,
  ) {}

  async procesarOutbox(
    operaciones: OperacionOutboxDto[],
    user: AuthUser,
  ): Promise<OutboxSyncResultItem[]> {
    const resultados: OutboxSyncResultItem[] = [];

    for (const op of operaciones) {
      try {
        if (op.tipo === TipoOperacionOutbox.MOVIMIENTO_ALMACEN) {
          await this.almacenService.registrarMovimiento(
            op.payload as RegistrarMovimientoAlmacenDto,
            user,
          );
        } else if (op.tipo === TipoOperacionOutbox.ASISTENCIA_JORNAL) {
          await this.personalService.registrarAsistencias(
            op.payload as RegistrarAsistenciasDto,
            user,
          );
        } else if (op.tipo === TipoOperacionOutbox.AVANCE_ITEM) {
          await this.avanceService.registrarAvance(
            op.payload as RegistrarAvanceItemDto,
            user,
          );
        } else if (op.tipo === TipoOperacionOutbox.AVANCE_DESTAJO) {
          await this.personalService.certificarAvanceDestajo(
            op.payload as CertificarDestajoDto,
            user,
          );
        }
        resultados.push({ clientUuid: op.clientUuid, estado: 'SINCRONIZADO' });
      } catch (err: unknown) {
        const detalle =
          err instanceof Error ? err.message : 'Error de sincronización';
        resultados.push({
          clientUuid: op.clientUuid,
          estado: 'CONFLICTO',
          detalle,
        });
      }
    }

    return resultados;
  }

  async obtenerPanelMultiProyecto(
    incluirHistoricas = false,
  ): Promise<ResumenObraMultiProyecto[]> {
    const cartera = await this.repo.findCarteraActivaKpis(incluirHistoricas);
    const ahora = Date.now();

    return cartera.map((p) => {
      const diasTrans = Math.max(
        0,
        (ahora - p.fechaInicio.getTime()) / MS_POR_DIA,
      );
      const fraccionTiempo =
        p.plazoDias > 0 ? Math.min(1, diasTrans / p.plazoDias) : 0;
      const pv = p.presupuestoTotal * fraccionTiempo;
      const ac = p.costoRealMateriales + p.costoRealManoObra;
      const evm = calcularMetricasEvm({ pv, ev: p.valorGanadoEv, ac });

      return {
        id: p.id,
        nombre: p.nombre,
        estado: p.estado,
        alertasRop: p.alertasRop,
        contratosEnRojo: p.contratosEnRojo,
        evm,
      };
    });
  }

  async generarEnlaceCliente(
    dto: GenerarEnlaceClienteDto,
  ): Promise<{ token: string; expiraEn: Date | null }> {
    const token = randomBytes(24).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiraEn = dto.diasVigencia
      ? new Date(Date.now() + dto.diasVigencia * 86_400_000)
      : null;

    await this.repo.createEnlaceCliente(dto.proyectoId, tokenHash, expiraEn);
    return { token, expiraEn };
  }

  async revocarEnlacesCliente(
    proyectoId: string,
  ): Promise<{ revocado: boolean }> {
    await this.repo.revocarEnlaces(proyectoId);
    return { revocado: true };
  }

  async obtenerPortalPublico(token: string): Promise<PortalClientePublicoDto> {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const registro = await this.repo.findPortalPorTokenHash(tokenHash);
    if (!registro || !registro.activo) {
      throw new AppError(
        'Este enlace de seguimiento ha expirado o fue revocado',
        401,
        'ENLACE_PORTAL_INVALIDO',
      );
    }
    if (registro.expiraEn && registro.expiraEn < new Date()) {
      throw new AppError(
        'Este enlace de seguimiento ha expirado o fue revocado',
        401,
        'ENLACE_PORTAL_EXPIRADO',
      );
    }
    return registro.portal;
  }
}
