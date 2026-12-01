import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import {
  ActaRecepcion,
  AvanceItem,
  CertificadoAvance,
  LiquidacionFinal,
  RolUsuario,
} from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { AvanceCierreService } from './avance-cierre.service';
import {
  EmitirCertificadoDto,
  RegistrarActaDto,
  RegistrarAvanceItemDto,
} from './dto/avance-cierre.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('avance-cierre')
export class AvanceCierreController {
  constructor(private readonly service: AvanceCierreService) {}

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.CAPATAZ)
  @Post('avances')
  registrarAvance(
    @Body() dto: RegistrarAvanceItemDto,
    @CurrentUser() user: AuthUser,
  ): Promise<{ idempotente: boolean; avance: AvanceItem }> {
    return this.service.registrarAvance(dto, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('certificados')
  emitirCertificado(
    @Body() dto: EmitirCertificadoDto,
  ): Promise<CertificadoAvance> {
    return this.service.emitirCertificado(dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('actas')
  registrarActa(@Body() dto: RegistrarActaDto): Promise<ActaRecepcion> {
    return this.service.registrarActa(dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('proyecto/:proyectoId/liquidacion-final')
  generarLiquidacionFinal(
    @Param('proyectoId') proyectoId: string,
  ): Promise<LiquidacionFinal> {
    return this.service.generarLiquidacionFinal(proyectoId);
  }
}
