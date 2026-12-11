import { Module } from '@nestjs/common';
import { DatabaseModule } from './database.module.js';
import { AppController } from './app.controller.js';
import { HealthService } from './health.service.js';

@Module({ imports: [DatabaseModule.register()], controllers: [AppController], providers: [HealthService] })
export class AppModule {}
