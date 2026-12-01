import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CronogramaResumenDto, CronogramaService } from './cronograma.service';
import {
  AjustarCuadrillaDto,
  CrearActividadCpmDto,
  CrearPrecedenciaDto,
} from './dto/cronograma.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('cronograma')
export class CronogramaController {
  constructor(private readonly service: CronogramaService) {}

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.CAPATAZ)
  @Get('proyecto/:proyectoId')
  obtener(
    @Param('proyectoId') proyectoId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    return this.service.obtenerProyecto(proyectoId, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('actividades')
  crearActividad(
    @Body() dto: CrearActividadCpmDto,
    @CurrentUser() user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    return this.service.crearActividad(dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Patch('actividades/:id/cuadrilla')
  ajustarCuadrilla(
    @Param('id') id: string,
    @Body() dto: AjustarCuadrillaDto,
    @CurrentUser() user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    return this.service.ajustarCuadrilla(id, dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('precedencias')
  agregarPrecedencia(
    @Body() dto: CrearPrecedenciaDto,
    @CurrentUser() user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    return this.service.agregarPrecedencia(dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Delete('precedencias/:predecesoraId/:sucesoraId')
  eliminarPrecedencia(
    @Param('predecesoraId') predecesoraId: string,
    @Param('sucesoraId') sucesoraId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<CronogramaResumenDto> {
    return this.service.eliminarPrecedencia(predecesoraId, sucesoraId, user);
  }
}
