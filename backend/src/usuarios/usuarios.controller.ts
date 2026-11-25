import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  UseGuards,
} from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UsuariosService } from './usuarios.service';
import { CrearUsuarioDto } from './dto/crear-usuario.dto';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto';
import { UsuarioSinPassword } from './usuarios.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Post()
  create(@Body() dto: CrearUsuarioDto): Promise<UsuarioSinPassword> {
    return this.usuariosService.create(dto);
  }

  @Get()
  findAll(): Promise<UsuarioSinPassword[]> {
    return this.usuariosService.findAll();
  }

  @Get(':id')
  findById(@Param('id') id: string): Promise<UsuarioSinPassword> {
    return this.usuariosService.findById(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: ActualizarUsuarioDto,
  ): Promise<UsuarioSinPassword> {
    return this.usuariosService.update(id, dto);
  }
}
