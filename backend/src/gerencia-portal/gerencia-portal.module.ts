import { Module } from '@nestjs/common';
import { AlmacenModule } from '../almacen/almacen.module';
import { PersonalModule } from '../personal/personal.module';
import { AvanceCierreModule } from '../avance-cierre/avance-cierre.module';
import { GerenciaPortalController } from './gerencia-portal.controller';
import { GerenciaPortalService } from './gerencia-portal.service';
import { GerenciaPortalRepository } from './gerencia-portal.repository';

@Module({
  imports: [AlmacenModule, PersonalModule, AvanceCierreModule],
  controllers: [GerenciaPortalController],
  providers: [GerenciaPortalService, GerenciaPortalRepository],
  exports: [GerenciaPortalService],
})
export class GerenciaPortalModule {}
