import { Module } from '@nestjs/common';
import { CronogramaController } from './cronograma.controller';
import { CronogramaService } from './cronograma.service';
import { CronogramaRepository } from './cronograma.repository';

@Module({
  controllers: [CronogramaController],
  providers: [CronogramaService, CronogramaRepository],
  exports: [CronogramaService, CronogramaRepository],
})
export class CronogramaModule {}
