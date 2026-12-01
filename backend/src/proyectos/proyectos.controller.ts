import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Proyecto, RolUsuario } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ProyectosService, type ProyectoResumen } from './proyectos.service';
import {
  ActualizarEstadoProyectoDto,
  CrearProyectoDto,
} from './dto/proyecto.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('proyectos')
export class ProyectosController {
  constructor(private readonly proyectosService: ProyectosService) {}

  @Roles(
    RolUsuario.ADMIN,
    RolUsuario.GERENTE,
    RolUsuario.ALMACENERO,
    RolUsuario.CAPATAZ,
  )
  @Get()
  findAll(@CurrentUser() user: AuthUser): Promise<ProyectoResumen[]> {
    return this.proyectosService.findAllForUser(user);
  }

  @Roles(
    RolUsuario.ADMIN,
    RolUsuario.GERENTE,
    RolUsuario.ALMACENERO,
    RolUsuario.CAPATAZ,
  )
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<Proyecto> {
    return this.proyectosService.findByIdForUser(id, user);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post()
  create(@Body() dto: CrearProyectoDto): Promise<Proyecto> {
    return this.proyectosService.create(dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: ActualizarEstadoProyectoDto,
  ): Promise<Proyecto> {
    return this.proyectosService.update(id, dto);
  }
}
