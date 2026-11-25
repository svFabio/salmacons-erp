import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { ClientesModule } from './clientes/clientes.module';
import { ProyectosModule } from './proyectos/proyectos.module';
import { InsumosModule } from './insumos/insumos.module';
import { PresupuestosModule } from './presupuestos/presupuestos.module';
import { CronogramaModule } from './cronograma/cronograma.module';
import { AlmacenModule } from './almacen/almacen.module';
import { PersonalModule } from './personal/personal.module';
import { AvanceCierreModule } from './avance-cierre/avance-cierre.module';
import { GerenciaPortalModule } from './gerencia-portal/gerencia-portal.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsuariosModule,
    ClientesModule,
    ProyectosModule,
    InsumosModule,
    PresupuestosModule,
    CronogramaModule,
    AlmacenModule,
    PersonalModule,
    AvanceCierreModule,
    GerenciaPortalModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
