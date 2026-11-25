import { Module } from '@nestjs/common';
import { PresupuestosController } from './presupuestos.controller';
import { PresupuestosService } from './presupuestos.service';
import { PresupuestosRepository } from './presupuestos.repository';

@Module({
  controllers: [PresupuestosController],
  providers: [PresupuestosService, PresupuestosRepository],
  exports: [PresupuestosService, PresupuestosRepository],
})
export class PresupuestosModule {}
