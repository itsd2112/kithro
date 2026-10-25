import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import type { HealthResponse, ReadinessResponse } from '@aaspaas/contracts';
import { DatabaseService } from '../database/database.service.js';

@Controller()
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get('health')
  health(): HealthResponse {
    // Liveness deliberately does not query PostgreSQL or wake serverless compute.
    return {
      status: 'ok',
      service: 'aaspaas-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async readiness(): Promise<ReadinessResponse> {
    if (!(await this.database.isReady())) {
      throw new ServiceUnavailableException({ status: 'unavailable', database: 'unavailable' });
    }
    return { status: 'ready', database: 'connected' };
  }
}
