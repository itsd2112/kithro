import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

export function configureApp(app: INestApplication, webOrigin: string): void {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({ origin: webOrigin, credentials: true });
}
