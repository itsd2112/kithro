import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';

export function configureApp(
  app: INestApplication,
  webOrigin: string,
  trustedProxyCidrs: string[] = [],
  webStaticDir = '',
): void {
  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', trustedProxyCidrs.length ? trustedProxyCidrs : false);
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({ origin: webOrigin, credentials: true });
  if (webStaticDir) {
    const directory = resolve(webStaticDir);
    (app as NestExpressApplication).useStaticAssets(directory, { index: 'index.html' });
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (
        req.method === 'GET' &&
        ['/help', '/privacy', '/terms', '/community-guidelines'].includes(req.path)
      ) {
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(resolve(directory, 'index.html'));
      }
      next();
    });
  }
}
