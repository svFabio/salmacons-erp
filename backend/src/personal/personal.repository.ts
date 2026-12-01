import { Injectable } from '@nestjs/common';
import {
  AnticipoTrabajador,
  AsistenciaJornal,
  AvanceDestajo,
  ContratoDestajo,
  EstadoSemaforo,
  PlanillaLiquidacion,
  Trabajador,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CrearAnticipoDto,
  CrearContratoDestajoDto,
  CrearTrabajadorDto,
  ItemAsistenciaDto,
} from './dto/personal.dto';

export type ContratoConAvances = ContratoDestajo & {
  avances: AvanceDestajo[];
};

@Injectable()
export class PersonalRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findTrabajadores(): Promise<Trabajador[]> {
    return this.prisma.trabajador.findMany({
      where: { activo: true },
      orderBy: { nombreCompleto: 'asc' },
    });
  }

  async createTrabajador(dto: CrearTrabajadorDto): Promise<Trabajador> {
    return this.prisma.trabajador.create({ data: dto });
  }

  async upsertAsistencias(
    proyectoId: string,
    registros: ItemAsistenciaDto[],
  ): Promise<AsistenciaJornal[]> {
    return this.prisma.$transaction(
      registros.map((r) =>
        this.prisma.asistenciaJornal.upsert({
          where: {
            proyectoId_trabajadorId_fecha: {
              proyectoId,
              trabajadorId: r.trabajadorId,
              fecha: new Date(r.fecha),
            },
          },
          update: {
            fraccion: r.fraccion,
            observacion: r.observacion,
          },
          create: {
            id: r.id,
            proyectoId,
            trabajadorId: r.trabajadorId,
            fecha: new Date(r.fecha),
            fraccion: r.fraccion,
            observacion: r.observacion,
          },
        }),
      ),
    );
  }

  async createAnticipo(dto: CrearAnticipoDto): Promise<AnticipoTrabajador> {
    return this.prisma.anticipoTrabajador.create({
      data: {
        proyectoId: dto.proyectoId,
        trabajadorId: dto.trabajadorId,
        fecha: new Date(dto.fecha),
        monto: dto.monto,
        observacion: dto.observacion,
      },
    });
  }

  async findDatosPlanilla(
    proyectoId: string,
    fechaInicio: Date,
    fechaFin: Date,
  ): Promise<{
    asistencias: (AsistenciaJornal & { trabajador: Trabajador })[];
    anticipos: AnticipoTrabajador[];
  }> {
    const [asistencias, anticipos] = await Promise.all([
      this.prisma.asistenciaJornal.findMany({
        where: { proyectoId, fecha: { gte: fechaInicio, lte: fechaFin } },
        include: { trabajador: true },
      }),
      this.prisma.anticipoTrabajador.findMany({
        where: { proyectoId, fecha: { gte: fechaInicio, lte: fechaFin } },
      }),
    ]);
    return { asistencias, anticipos };
  }

  async createPlanilla(data: {
    proyectoId: string;
    periodicidad: PlanillaLiquidacion['periodicidad'];
    fechaInicio: Date;
    fechaFin: Date;
    totalLiquido: number;
    aprobada: boolean;
  }): Promise<PlanillaLiquidacion> {
    return this.prisma.planillaLiquidacion.create({ data });
  }

  async findContratosDestajo(
    proyectoId: string,
  ): Promise<ContratoConAvances[]> {
    return this.prisma.contratoDestajo.findMany({
      where: { proyectoId },
      include: { avances: { orderBy: { fecha: 'asc' } } },
    });
  }

  async findContratoDestajoById(
    id: string,
  ): Promise<ContratoConAvances | null> {
    return this.prisma.contratoDestajo.findUnique({
      where: { id },
      include: { avances: { orderBy: { fecha: 'asc' } } },
    });
  }

  async createContratoDestajo(
    dto: CrearContratoDestajoDto,
  ): Promise<ContratoDestajo> {
    return this.prisma.contratoDestajo.create({
      data: {
        proyectoId: dto.proyectoId,
        itemId: dto.itemId,
        contratista: dto.contratista,
        precioPactado: dto.precioPactado,
        cantidadContratada: dto.cantidadContratada,
        pctGarantia: dto.pctGarantia ?? 5,
        fechaInicio: new Date(dto.fechaInicio),
        fechaFin: new Date(dto.fechaFin),
      },
    });
  }

  async createAvanceDestajo(data: {
    id: string;
    contratoId: string;
    fecha: Date;
    cantidadMedida: number;
    montoRetenidoGarantia: number;
    semaforo: EstadoSemaforo;
  }): Promise<AvanceDestajo> {
    return this.prisma.avanceDestajo.create({ data });
  }

  async liberarGarantia(contratoId: string): Promise<void> {
    await this.prisma.avanceDestajo.updateMany({
      where: { contratoId },
      data: { garantiaLiberada: true },
    });
  }
}
