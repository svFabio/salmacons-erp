import { Module } from '@nestjs/common';
import { AvanceCierreController } from './avance-cierre.controller';
import { AvanceCierreService } from './avance-cierre.service';
import { AvanceCierreRepository } from './avance-cierre.repository';

@Module({
  controllers: [AvanceCierreController],
  providers: [AvanceCierreService, AvanceCierreRepository],
  exports: [AvanceCierreService, AvanceCierreRepository],
})
export class AvanceCierreModule {}
