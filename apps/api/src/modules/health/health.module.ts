import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

// 将存活检查的路由和服务封装在一起，保持其独立于数据库查询。
@Module({ controllers: [HealthController], providers: [HealthService] })
export class HealthModule {}
