import { Module } from '@nestjs/common';
import { PresupuestosModule } from '../presupuestos/presupuestos.module';
import { AlmacenController } from './almacen.controller';
import { AlmacenService } from './almacen.service';
import { AlmacenRepository } from './almacen.repository';

@Module({
  imports: [PresupuestosModule],
  controllers: [AlmacenController],
  providers: [AlmacenService, AlmacenRepository],
  exports: [AlmacenService, AlmacenRepository],
})
export class AlmacenModule {}
