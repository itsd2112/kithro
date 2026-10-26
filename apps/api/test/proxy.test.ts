import 'reflect-metadata';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Controller, Get, Module, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../src/bootstrap.js';
import { AuthService } from '../src/auth/auth.service.js';
import { AuthRepository } from '../src/auth/auth.repository.js';
import { GoogleService } from '../src/auth/google.service.js';
@Controller('proxy-test')
class ProxyTestController {
  constructor(private readonly auth: AuthService) {}
  @Get() async start(@Req() req: Request) {
    await this.auth.startLogin(req.ip ?? 'unknown');
    return { ip: req.ip };
  }
}
@Module({
  controllers: [ProxyTestController],
  providers: [
    AuthService,
    { provide: AuthRepository, useValue: { beginLogin: async () => {} } },
    {
      provide: GoogleService,
      useValue: { configured: true, authorizationUrl: () => 'https://example.invalid/oauth' },
    },
  ],
})
class ProxyTestModule {}
describe('trusted proxy login limits', () => {
  async function server(trusted: string[]) {
    const module = await Test.createTestingModule({ imports: [ProxyTestModule] }).compile();
    const app = module.createNestApplication();
    configureApp(app, 'http://localhost:5173', trusted);
    await app.init();
    return app;
  }
  it('keeps independent client limits behind an explicitly trusted proxy', async () => {
    const app = await server(['127.0.0.1', '::1']);
    try {
      for (let i = 1; i <= 11; i++) {
        const r = await request(app.getHttpServer())
          .get('/api/proxy-test')
          .set('X-Forwarded-For', `198.51.100.${i}`)
          .expect(200);
        assert.equal(r.body.ip, `198.51.100.${i}`);
      }
      for (let i = 0; i < 9; i++)
        await request(app.getHttpServer())
          .get('/api/proxy-test')
          .set('X-Forwarded-For', '198.51.100.1')
          .expect(200);
      await request(app.getHttpServer())
        .get('/api/proxy-test')
        .set('X-Forwarded-For', '198.51.100.1')
        .expect(429);
      // An injected leftmost address cannot replace the first untrusted hop.
      await request(app.getHttpServer())
        .get('/api/proxy-test')
        .set('X-Forwarded-For', '203.0.113.99, 198.51.100.1')
        .expect(429);
    } finally {
      await app.close();
    }
  });
  it('ignores forwarded headers when the connecting peer is not trusted', async () => {
    const app = await server(['10.20.0.0/16']);
    try {
      for (let i = 1; i <= 10; i++)
        await request(app.getHttpServer())
          .get('/api/proxy-test')
          .set('X-Forwarded-For', `198.51.100.${i}`)
          .expect(200);
      await request(app.getHttpServer())
        .get('/api/proxy-test')
        .set('X-Forwarded-For', '198.51.100.111')
        .expect(429);
    } finally {
      await app.close();
    }
  });
});
