import { Module } from '@nestjs/common';
import { InsumosController } from './insumos.controller';
import { InsumosService } from './insumos.service';
import { InsumosRepository } from './insumos.repository';

@Module({
  controllers: [InsumosController],
  providers: [InsumosService, InsumosRepository],
  exports: [InsumosService, InsumosRepository],
})
export class InsumosModule {}
