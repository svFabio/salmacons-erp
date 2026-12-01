import { Injectable } from '@nestjs/common';
import {
  AnticipoTrabajador,
  AsistenciaJornal,
  AvanceDestajo,
  ContratoDestajo,
  PlanillaLiquidacion,
  Trabajador,
} from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { AppError } from '../common/errors/app.error';
import { assertAccesoProyecto } from '../common/guards/proyecto-access.helper';
import {
  CertificacionDestajoResult,
  evaluarCertificacionDestajo,
} from '../domain/destajo.engine';
import {
  type ContratoConAvances,
  PersonalRepository,
} from './personal.repository';

export type { ContratoConAvances };
import {
  CertificarDestajoDto,
  CrearAnticipoDto,
  CrearContratoDestajoDto,
  CrearTrabajadorDto,
  GenerarPlanillaDto,
  RegistrarAsistenciasDto,
} from './dto/personal.dto';

export interface LineaPlanillaDto {
  trabajadorId: string;
  nombreCompleto: string;
  diasTrabajados: number;
  jornalDiario: number;
  ganadoBruto: number;
  anticipos: number;
  liquidoPagable: number;
}

@Injectable()
export class PersonalService {
  constructor(private readonly repo: PersonalRepository) {}

  async listarTrabajadores(): Promise<Trabajador[]> {
    return this.repo.findTrabajadores();
  }

  async crearTrabajador(dto: CrearTrabajadorDto): Promise<Trabajador> {
    return this.repo.createTrabajador(dto);
  }

  async registrarAsistencias(
    dto: RegistrarAsistenciasDto,
    user: AuthUser,
  ): Promise<AsistenciaJornal[]> {
    assertAccesoProyecto(user, dto.proyectoId);
    return this.repo.upsertAsistencias(dto.proyectoId, dto.registros);
  }

  async registrarAnticipo(
    dto: CrearAnticipoDto,
    user: AuthUser,
  ): Promise<AnticipoTrabajador> {
    assertAccesoProyecto(user, dto.proyectoId);
    return this.repo.createAnticipo(dto);
  }

  async generarPlanilla(dto: GenerarPlanillaDto): Promise<{
    planilla: PlanillaLiquidacion;
    lineas: LineaPlanillaDto[];
  }> {
    const inicio = new Date(dto.fechaInicio);
    const fin = new Date(dto.fechaFin);
    if (fin < inicio) {
      throw new AppError(
        'La fecha fin debe ser mayor o igual a la fecha inicio',
        400,
        'PLANILLA_FECHAS_INVALIDAS',
      );
    }

    const { asistencias, anticipos } = await this.repo.findDatosPlanilla(
      dto.proyectoId,
      inicio,
      fin,
    );

    const mapa = new Map<string, LineaPlanillaDto>();
    for (const a of asistencias) {
      const fraccion = Number(a.fraccion);
      const jornal = Number(a.trabajador.jornalDiario);
      const actual = mapa.get(a.trabajadorId);
      if (actual) {
        actual.diasTrabajados += fraccion;
        actual.ganadoBruto =
          Math.round(actual.diasTrabajados * jornal * 100) / 100;
      } else {
        mapa.set(a.trabajadorId, {
          trabajadorId: a.trabajadorId,
          nombreCompleto: a.trabajador.nombreCompleto,
          diasTrabajados: fraccion,
          jornalDiario: jornal,
          ganadoBruto: Math.round(fraccion * jornal * 100) / 100,
          anticipos: 0,
          liquidoPagable: 0,
        });
      }
    }

    for (const ant of anticipos) {
      const linea = mapa.get(ant.trabajadorId);
      if (linea) {
        linea.anticipos += Number(ant.monto);
      }
    }

    let totalLiquido = 0;
    const lineas = Array.from(mapa.values()).map((l) => {
      const liquido = Math.round((l.ganadoBruto - l.anticipos) * 100) / 100;
      if (liquido < 0) {
        throw new AppError(
          `El anticipo de ${l.nombreCompleto} excede su devengado`,
          400,
          'ANTICIPO_EXCEDE_DEVENGADO',
        );
      }
      totalLiquido += liquido;
      return { ...l, liquidoPagable: liquido };
    });

    const planilla = await this.repo.createPlanilla({
      proyectoId: dto.proyectoId,
      periodicidad: dto.periodicidad,
      fechaInicio: inicio,
      fechaFin: fin,
      totalLiquido: Math.round(totalLiquido * 100) / 100,
      aprobada: true,
    });

    return { planilla, lineas };
  }

  async listarContratosDestajo(
    proyectoId: string,
  ): Promise<ContratoConAvances[]> {
    return this.repo.findContratosDestajo(proyectoId);
  }

  async crearContratoDestajo(
    dto: CrearContratoDestajoDto,
  ): Promise<ContratoDestajo> {
    if (new Date(dto.fechaFin) <= new Date(dto.fechaInicio)) {
      throw new AppError(
        'La fecha límite debe ser estrictamente posterior a la de inicio',
        400,
        'DESTAJO_FECHAS_INVALIDAS',
      );
    }
    return this.repo.createContratoDestajo(dto);
  }

  async certificarAvanceDestajo(
    dto: CertificarDestajoDto,
    user: AuthUser,
  ): Promise<{
    registro: AvanceDestajo;
    evaluacion: CertificacionDestajoResult;
  }> {
    const contrato = await this.repo.findContratoDestajoById(dto.contratoId);
    if (!contrato) {
      throw new AppError(
        'Contrato a destajo no encontrado',
        404,
        'CONTRATO_NO_ENCONTRADO',
      );
    }
    assertAccesoProyecto(user, contrato.proyectoId);

    const acumuladoPrevio = contrato.avances.reduce(
      (acc, av) => acc + Number(av.cantidadMedida),
      0,
    );
    const msDia = 86_400_000;
    const fechaCert = new Date(dto.fecha);
    const plazoTotalDias = Math.max(
      1,
      Math.ceil(
        (contrato.fechaFin.getTime() - contrato.fechaInicio.getTime()) / msDia,
      ),
    );
    const diasTranscurridos = Math.max(
      1,
      Math.ceil((fechaCert.getTime() - contrato.fechaInicio.getTime()) / msDia),
    );

    const evaluacion = evaluarCertificacionDestajo({
      cantidadContratada: Number(contrato.cantidadContratada),
      acumuladoPrevio,
      medicionActual: dto.cantidadMedida,
      precioPactado: Number(contrato.precioPactado),
      pctGarantia: Number(contrato.pctGarantia),
      diasTranscurridos,
      plazoTotalDias,
    });

    const registro = await this.repo.createAvanceDestajo({
      id: dto.id,
      contratoId: dto.contratoId,
      fecha: fechaCert,
      cantidadMedida: dto.cantidadMedida,
      montoRetenidoGarantia: evaluacion.montoRetenidoGarantia,
      semaforo: evaluacion.semaforo,
    });

    return { registro, evaluacion };
  }

  async liberarGarantia(contratoId: string): Promise<{ liberado: boolean }> {
    const contrato = await this.repo.findContratoDestajoById(contratoId);
    if (!contrato) {
      throw new AppError(
        'Contrato a destajo no encontrado',
        404,
        'CONTRATO_NO_ENCONTRADO',
      );
    }
    await this.repo.liberarGarantia(contratoId);
    return { liberado: true };
  }
}
