import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { HealthService } from './health.service.js';

@Module({ controllers: [AppController], providers: [HealthService] })
export class AppModule {}
