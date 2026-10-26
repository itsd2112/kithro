import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

export function configureApp(
  app: INestApplication,
  webOrigin: string,
  trustedProxyCidrs: string[] = [],
): void {
  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', trustedProxyCidrs.length ? trustedProxyCidrs : false);
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({ origin: webOrigin, credentials: true });
}
