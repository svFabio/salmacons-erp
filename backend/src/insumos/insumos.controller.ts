import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Insumo, RolUsuario, TipoInsumo } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { InsumosService, ResultadoImportacionInsumos } from './insumos.service';
import {
  ActualizarInsumoDto,
  CrearInsumoDto,
  ImportarInsumosDto,
} from './dto/insumo.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('insumos')
export class InsumosController {
  constructor(private readonly insumosService: InsumosService) {}

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE, RolUsuario.ALMACENERO)
  @Get()
  findAll(
    @Query('tipo', new ParseEnumPipe(TipoInsumo, { optional: true }))
    tipo?: TipoInsumo,
    @Query('inactivos') inactivos?: string,
  ): Promise<Insumo[]> {
    return this.insumosService.findAll(tipo, inactivos === 'true');
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post()
  create(@Body() dto: CrearInsumoDto): Promise<Insumo> {
    return this.insumosService.create(dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Post('importar')
  importar(
    @Body() dto: ImportarInsumosDto,
  ): Promise<ResultadoImportacionInsumos> {
    return this.insumosService.importarCatalogo(dto.filas);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: ActualizarInsumoDto,
  ): Promise<Insumo> {
    return this.insumosService.update(id, dto);
  }

  @Roles(RolUsuario.ADMIN, RolUsuario.GERENTE)
  @Delete(':id')
  remove(@Param('id') id: string): Promise<{ archivado: boolean }> {
    return this.insumosService.removeOrInactivate(id);
  }
}
