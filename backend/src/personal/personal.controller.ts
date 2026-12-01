import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  AnticipoTrabajador,
  AsistenciaJornal,
  AvanceDestajo,
  ContratoDestajo,
  PlanillaLiquidacion,
  RolUsuario,
  Trabajador,
} from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CertificacionDestajoResult } from '../domain/destajo.engine';
import {
  type ContratoConAvances,
  LineaPlanillaDto,
  PersonalService,
} from './personal.service';
import {
  CertificarDestajoDto,
  CrearAnticipoDto,
  CrearContratoDestajoDto,
  CrearTrabajadorDto,
  GenerarPlanillaDto,
  RegistrarAsistenciasDto,
} from './dto/personal.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('personal')
export class PersonalController {
  constructor(private readonly service: PersonalService) {}

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.CAPATAZ)
  @Get('trabajadores')
  listarTrabajadores(): Promise<Trabajador[]> {
    return this.service.listarTrabajadores();
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('trabajadores')
  crearTrabajador(@Body() dto: CrearTrabajadorDto): Promise<Trabajador> {
    return this.service.crearTrabajador(dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.CAPATAZ)
  @Post('asistencias')
  registrarAsistencias(
    @Body() dto: RegistrarAsistenciasDto,
    @CurrentUser() user: AuthUser,
  ): Promise<AsistenciaJornal[]> {
    return this.service.registrarAsistencias(dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.CAPATAZ)
  @Post('anticipos')
  registrarAnticipo(
    @Body() dto: CrearAnticipoDto,
    @CurrentUser() user: AuthUser,
  ): Promise<AnticipoTrabajador> {
    return this.service.registrarAnticipo(dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('planillas')
  generarPlanilla(
    @Body() dto: GenerarPlanillaDto,
  ): Promise<{ planilla: PlanillaLiquidacion; lineas: LineaPlanillaDto[] }> {
    return this.service.generarPlanilla(dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.CAPATAZ)
  @Get('proyecto/:proyectoId/contratos-destajo')
  listarContratos(
    @Param('proyectoId') proyectoId: string,
  ): Promise<ContratoConAvances[]> {
    return this.service.listarContratosDestajo(proyectoId);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('contratos-destajo')
  crearContrato(
    @Body() dto: CrearContratoDestajoDto,
  ): Promise<ContratoDestajo> {
    return this.service.crearContratoDestajo(dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.CAPATAZ)
  @Post('destajo/certificar')
  certificar(
    @Body() dto: CertificarDestajoDto,
    @CurrentUser() user: AuthUser,
  ): Promise<{
    registro: AvanceDestajo;
    evaluacion: CertificacionDestajoResult;
  }> {
    return this.service.certificarAvanceDestajo(dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('contratos-destajo/:id/liberar-garantia')
  liberarGarantia(@Param('id') id: string): Promise<{ liberado: boolean }> {
    return this.service.liberarGarantia(id);
  }
}
