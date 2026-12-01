import { Module } from '@nestjs/common';
import { PersonalController } from './personal.controller';
import { PersonalService } from './personal.service';
import { PersonalRepository } from './personal.repository';

@Module({
  controllers: [PersonalController],
  providers: [PersonalService, PersonalRepository],
  exports: [PersonalService, PersonalRepository],
})
export class PersonalModule {}
