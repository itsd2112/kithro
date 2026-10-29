import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import type { Environment } from './config/environment.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService<Environment, true>);
  configureApp(
    app,
    config.get('WEB_ORIGIN', { infer: true }),
    config.get('TRUSTED_PROXY_CIDRS', { infer: true }),
    config.get('WEB_STATIC_DIR', { infer: true }),
  );
  app.enableShutdownHooks();
  const port = config.get('API_PORT', { infer: true });
  const host = config.get('API_HOST', { infer: true });
  await app.listen(port, host);
  Logger.log(`Aaspaas API listening at http://${host}:${port}/api`, 'Bootstrap');
}

bootstrap().catch(() => {
  Logger.error('API startup failed. Check configuration and port availability.', 'Bootstrap');
  process.exitCode = 1;
});
