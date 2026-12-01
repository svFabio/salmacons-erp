import { Injectable } from '@nestjs/common';
import { ActividadCpm, PrecedenciaCpm } from '@prisma/client';
import type { AuthUser } from '../auth/auth.types';
import { AppError } from '../common/errors/app.error';
import { assertAccesoProyecto } from '../common/guards/proyecto-access.helper';
import {
  calcularDuracionPorCuadrilla,
  calcularDuracionProporcionalObreros,
  calcularRutaCriticaCpm,
} from '../domain/cpm.engine';
import { CronogramaRepository } from './cronograma.repository';
import {
  AjustarCuadrillaDto,
  CrearActividadCpmDto,
  CrearPrecedenciaDto,
} from './dto/cronograma.dto';

export interface CronogramaResumenDto {
  duracionTotal: number;
  actividades: (ActividadCpm & { esCritica: boolean })[];
  precedencias: PrecedenciaCpm[];
}

@Injectable()
export class CronogramaService {
  constructor(private readonly repo: CronogramaRepository) {}

  private async calcularYGuardarProyecto(
    proyectoId: string,
    persistir: boolean,
  ): Promise<CronogramaResumenDto> {
    const [actividades, precedencias] = await Promise.all([
      this.repo.findActividadesByProyecto(proyectoId),
      this.repo.findPrecedenciasByProyecto(proyectoId),
    ]);

    const cpm = calcularRutaCriticaCpm(
      actividades.map((a) => ({ id: a.id, duracionDias: a.duracionDias })),
      precedencias.map((p) => ({
        predecesoraId: p.predecesoraId,
        sucesoraId: p.sucesoraId,
        tipo: p.tipo,
        lagDias: p.lagDias,
      })),
    );

    if (persistir && cpm.actividades.length > 0) {
      await this.repo.saveTiemposCalculados(cpm.actividades);
    }

    const criticasMap = new Map(cpm.actividades.map((c) => [c.id, c]));
    return {
      duracionTotal: cpm.duracionTotal,
      actividades: actividades.map((a) => {
        const calc = criticasMap.get(a.id);
        return {
          ...a,
          es: calc?.es ?? a.es,
          ef: calc?.ef ?? a.ef,
          ls: calc?.ls ?? a.ls,
          lf: calc?.lf ?? a.lf,
          holgura: calc?.holgura ?? a.holgura,
          esCritica: calc?.esCritica ?? false,
        };
      }),
      precedencias,
    };
  }

  async obtenerProyecto(
    proyectoId: string,
    user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    assertAccesoProyecto(user, proyectoId);
    return this.calcularYGuardarProyecto(proyectoId, false);
  }

  async crearActividad(
    dto: CrearActividadCpmDto,
    user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    assertAccesoProyecto(user, dto.proyectoId);
    if (dto.itemId) {
      const itemProyectoId = await this.repo.findItemProyectoId(dto.itemId);
      if (!itemProyectoId) {
        throw new AppError(
          'Partida constructiva no encontrada',
          404,
          'ITEM_NO_ENCONTRADO',
        );
      }
      if (itemProyectoId !== dto.proyectoId) {
        throw new AppError(
          'La partida constructiva no pertenece al proyecto indicado',
          400,
          'ITEM_PROYECTO_DISTINTO',
        );
      }
    }
    await this.repo.createActividad(dto);
    return this.calcularYGuardarProyecto(dto.proyectoId, true);
  }

  async ajustarCuadrilla(
    actividadId: string,
    dto: AjustarCuadrillaDto,
    user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    const act = await this.repo.findActividadById(actividadId);
    if (!act) {
      throw new AppError(
        'Actividad CPM no encontrada',
        404,
        'ACTIVIDAD_NO_ENCONTRADA',
      );
    }
    assertAccesoProyecto(user, act.proyectoId);

    const nuevaDuracion = act.item
      ? calcularDuracionPorCuadrilla(
          act.item.volumenNeto,
          act.item.rendimientoDiario,
          dto.obrerosAsignados,
        )
      : calcularDuracionProporcionalObreros(
          act.duracionDias,
          act.obrerosAsignados,
          dto.obrerosAsignados,
        );

    await this.repo.updateCuadrillaYDuracion(
      actividadId,
      dto.obrerosAsignados,
      nuevaDuracion,
    );
    return this.calcularYGuardarProyecto(act.proyectoId, true);
  }

  async agregarPrecedencia(
    dto: CrearPrecedenciaDto,
    user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    const pred = await this.repo.findActividadById(dto.predecesoraId);
    const suc = await this.repo.findActividadById(dto.sucesoraId);
    if (!pred || !suc || pred.proyectoId !== suc.proyectoId) {
      throw new AppError(
        'Las actividades deben pertenecer al mismo proyecto',
        400,
        'CPM_PROYECTO_DISTINTO',
      );
    }
    assertAccesoProyecto(user, pred.proyectoId);

    await this.repo.runSerializable(async (txStore) => {
      const [actividades, actuales] = await Promise.all([
        txStore.findActividadesMinByProyecto(pred.proyectoId),
        txStore.findPrecedenciasByProyecto(pred.proyectoId),
      ]);
      calcularRutaCriticaCpm(actividades, [
        ...actuales.map((p) => ({
          predecesoraId: p.predecesoraId,
          sucesoraId: p.sucesoraId,
          tipo: p.tipo,
          lagDias: p.lagDias,
        })),
        {
          predecesoraId: dto.predecesoraId,
          sucesoraId: dto.sucesoraId,
          tipo: dto.tipo,
          lagDias: dto.lagDias,
        },
      ]);
      await txStore.insertPrecedencia(dto);
    });
    return this.calcularYGuardarProyecto(pred.proyectoId, true);
  }

  async eliminarPrecedencia(
    predecesoraId: string,
    sucesoraId: string,
    user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    const [pred, suc] = await Promise.all([
      this.repo.findActividadById(predecesoraId),
      this.repo.findActividadById(sucesoraId),
    ]);
    if (!pred || !suc) {
      throw new AppError(
        'Actividad de precedencia no encontrada',
        404,
        'ACTIVIDAD_NO_ENCONTRADA',
      );
    }
    if (pred.proyectoId !== suc.proyectoId) {
      throw new AppError(
        'Las actividades deben pertenecer al mismo proyecto',
        400,
        'CPM_PROYECTO_DISTINTO',
      );
    }
    assertAccesoProyecto(user, pred.proyectoId);
    const eliminada = await this.repo.deletePrecedencia(
      predecesoraId,
      sucesoraId,
    );
    if (!eliminada) {
      throw new AppError(
        'Precedencia no encontrada',
        404,
        'PRECEDENCIA_NO_ENCONTRADA',
      );
    }
    return this.calcularYGuardarProyecto(pred.proyectoId, true);
  }
}
