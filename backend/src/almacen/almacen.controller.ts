import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { MovimientoAlmacen, RolUsuario } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import {
  AlmacenService,
  ComparativoMaterialDto,
  KardexItemView,
} from './almacen.service';
import { RegistrarMovimientoAlmacenDto } from './dto/almacen.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('almacen')
export class AlmacenController {
  constructor(private readonly service: AlmacenService) {}

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.ALMACENERO)
  @Get('proyecto/:proyectoId/kardex')
  obtenerKardex(
    @Param('proyectoId') proyectoId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<KardexItemView[]> {
    return this.service.obtenerKardex(proyectoId, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.ALMACENERO)
  @Post('movimientos')
  registrarMovimiento(
    @Body() dto: RegistrarMovimientoAlmacenDto,
    @CurrentUser() user: AuthUser,
  ): Promise<{ idempotente: boolean; movimiento: MovimientoAlmacen }> {
    return this.service.registrarMovimiento(dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.ALMACENERO)
  @Get('proyecto/:proyectoId/planificado-vs-real')
  compararPlanificadoVsReal(
    @Param('proyectoId') proyectoId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ComparativoMaterialDto[]> {
    return this.service.compararPlanificadoVsReal(proyectoId, user);
  }
}
