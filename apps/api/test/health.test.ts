import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { healthResponseSchema, readinessResponseSchema } from '@aaspaas/contracts';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { DatabaseService } from '../src/database/database.service.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('HTTP foundation', () => {
  let app: INestApplication;
  let databaseAvailable = true;
  const isReady = mock.fn(async () => databaseAvailable);

  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({ isReady })
      .compile();
    app = module.createNestApplication();
    configureApp(app, 'http://localhost:5173');
    await app.init();
  });

  beforeEach(() => {
    databaseAvailable = true;
    isReady.mock.resetCalls();
  });
  after(async () => app.close());

  it('keeps liveness healthy without touching the database', async () => {
    databaseAvailable = false;
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);
    assert.equal(healthResponseSchema.parse(response.body).service, 'aaspaas-api');
    assert.equal(isReady.mock.callCount(), 0);
    assert.equal(response.headers['x-powered-by'], undefined);
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
  });

  it('reports a ready database using the shared response contract', async () => {
    const response = await request(app.getHttpServer()).get('/api/ready').expect(200);
    assert.deepEqual(readinessResponseSchema.parse(response.body), {
      status: 'ready',
      database: 'connected',
    });
    assert.equal(isReady.mock.callCount(), 1);
  });

  it('returns 503 without exposing connection details when the database is unavailable', async () => {
    databaseAvailable = false;
    const response = await request(app.getHttpServer()).get('/api/ready').expect(503);
    assert.deepEqual(readinessResponseSchema.parse(response.body), {
      status: 'unavailable',
      database: 'unavailable',
    });
    assert.equal(JSON.stringify(response.body).includes('postgresql:'), false);
  });

  it('allows the configured frontend origin with credentials', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);
    assert.equal(response.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal(response.headers['access-control-allow-credentials'], 'true');
  });

  it('does not grant another origin credentialed browser access', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'https://untrusted.example')
      .expect(200);
    assert.notEqual(response.headers['access-control-allow-origin'], 'https://untrusted.example');
  });
});

describe('optional same-origin web hosting', () => {
  let app: INestApplication;
  let directory: string;
  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
    directory = await mkdtemp(join(tmpdir(), 'kithro-web-test-'));
    await writeFile(join(directory, 'index.html'), '<!doctype html><title>QA</title>');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({ isReady: async () => true })
      .compile();
    app = module.createNestApplication();
    configureApp(app, 'http://localhost:5173', [], directory);
    await app.init();
  });
  after(async () => {
    await app.close();
    await rm(directory, { recursive: true, force: true });
  });
  it('serves the app and policy routes without masking API 404s', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect(/<title>QA/);
    await request(app.getHttpServer())
      .get('/privacy')
      .expect(200)
      .expect(/<title>QA/);
    await request(app.getHttpServer()).get('/api/health').expect(200);
    await request(app.getHttpServer()).get('/api/no-such-route').expect(404);
    await request(app.getHttpServer()).get('/missing-asset.js').expect(404);
  });
});
