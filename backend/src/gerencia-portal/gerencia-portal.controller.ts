import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import {
  GerenciaPortalService,
  OutboxSyncResultItem,
  type PortalClientePublicoDto,
  ResumenObraMultiProyecto,
} from './gerencia-portal.service';
import {
  GenerarEnlaceClienteDto,
  SincronizarOutboxDto,
} from './dto/gerencia-portal.dto';

@Controller()
export class GerenciaPortalController {
  constructor(private readonly service: GerenciaPortalService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    RolUsuario.ADMIN,
    RolUsuario.GERENTE,
    RolUsuario.ALMACENERO,
    RolUsuario.CAPATAZ,
  )
  @Post('sync/outbox')
  sincronizarOutbox(
    @Body() dto: SincronizarOutboxDto,
    @CurrentUser() user: AuthUser,
  ): Promise<OutboxSyncResultItem[]> {
    return this.service.procesarOutbox(dto.operaciones, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Get('gerencia/multi-proyecto')
  panelMultiProyecto(
    @Query('historicas') historicas?: string,
  ): Promise<ResumenObraMultiProyecto[]> {
    return this.service.obtenerPanelMultiProyecto(historicas === 'true');
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('gerencia/portal-enlaces')
  generarEnlace(
    @Body() dto: GenerarEnlaceClienteDto,
  ): Promise<{ token: string; expiraEn: Date | null }> {
    return this.service.generarEnlaceCliente(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Delete('gerencia/portal-enlaces/:proyectoId')
  revocarEnlace(
    @Param('proyectoId') proyectoId: string,
  ): Promise<{ revocado: boolean }> {
    return this.service.revocarEnlacesCliente(proyectoId);
  }

  // Endpoint público de solo lectura estrictamente aislado de costos internos (HU-36)
  @Get('portal/:token')
  obtenerPortalPublico(
    @Param('token') token: string,
  ): Promise<PortalClientePublicoDto> {
    return this.service.obtenerPortalPublico(token);
  }
}
