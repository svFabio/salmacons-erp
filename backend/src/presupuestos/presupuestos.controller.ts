import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  ItemObra,
  OrdenCambio,
  PresupuestoRubro,
  PresupuestoVersion,
  RolUsuario,
} from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import {
  CascadaCabocoOutput,
  InsumoExplosionOutput,
} from '../domain/apu.engine';
import { ResultadoCorteDiametro } from '../domain/acero.engine';
import {
  PresupuestosService,
  type VersionCompleta,
} from './presupuestos.service';
import {
  CrearItemObraDto,
  CrearOrdenCambioDto,
  CrearRubroDto,
  GuardarApuDto,
  GuardarComputosDto,
  OptimizarAceroDto,
} from './dto/presupuesto.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
@Controller('presupuestos')
export class PresupuestosController {
  constructor(private readonly service: PresupuestosService) {}

  @Get('proyecto/:proyectoId/versiones')
  listarVersiones(
    @Param('proyectoId') proyectoId: string,
  ): Promise<VersionCompleta[]> {
    return this.service.listarVersiones(proyectoId);
  }

  @Post('versiones/:versionId/aprobar')
  aprobarVersion(
    @Param('versionId') versionId: string,
  ): Promise<PresupuestoVersion> {
    return this.service.aprobarVersion(versionId);
  }

  @Post('versiones/:versionId/clonar')
  clonarVersion(
    @Param('versionId') versionId: string,
  ): Promise<PresupuestoVersion> {
    return this.service.clonarVersion(versionId);
  }

  @Get('versiones/:versionId/explosion')
  explosionInsumos(
    @Param('versionId') versionId: string,
  ): Promise<InsumoExplosionOutput[]> {
    return this.service.explosionInsumos(versionId);
  }

  @Post('rubros')
  crearRubro(@Body() dto: CrearRubroDto): Promise<PresupuestoRubro> {
    return this.service.crearRubro(dto);
  }

  @Post('items')
  crearItem(@Body() dto: CrearItemObraDto): Promise<ItemObra> {
    return this.service.crearItem(dto);
  }

  @Post('items/:itemId/computos')
  guardarComputos(
    @Param('itemId') itemId: string,
    @Body() dto: GuardarComputosDto,
  ): Promise<ItemObra> {
    return this.service.guardarComputos(itemId, dto);
  }

  @Post('items/:itemId/apu')
  guardarApu(
    @Param('itemId') itemId: string,
    @Body() dto: GuardarApuDto,
  ): Promise<{ item: ItemObra; cascada: CascadaCabocoOutput }> {
    return this.service.guardarApu(itemId, dto);
  }

  @Post('items/:itemId/cortes-acero')
  optimizarAcero(
    @Param('itemId') itemId: string,
    @Body() dto: OptimizarAceroDto,
  ): Promise<ResultadoCorteDiametro[]> {
    return this.service.optimizarAcero(itemId, dto);
  }

  @Post('ordenes-cambio')
  registrarOrdenCambio(@Body() dto: CrearOrdenCambioDto): Promise<OrdenCambio> {
    return this.service.registrarOrdenCambio(dto);
  }

  @Get('proyecto/:proyectoId/ordenes-cambio')
  listarOrdenesCambio(
    @Param('proyectoId') proyectoId: string,
  ): Promise<OrdenCambio[]> {
    return this.service.listarOrdenesCambio(proyectoId);
  }
}
