import { z } from 'zod';
import { isIP } from 'node:net';

export function validTrustedProxy(value: string): boolean {
  const [address, prefix, extra] = value.split('/');
  const family = isIP(address ?? '');
  if (!family || extra !== undefined) return false;
  if (prefix === undefined) return true;
  return /^\d+$/.test(prefix) && Number(prefix) > 0 && Number(prefix) <= (family === 4 ? 32 : 128);
}

export const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  TRUSTED_PROXY_CIDRS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    )
    .refine(
      (values) => values.every(validTrustedProxy),
      'Use explicit trusted proxy IP addresses/CIDRs; wildcard and hop-count trust are not allowed.',
    ),
  API_HOST: z.string().default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_STATIC_DIR: z.string().default(''),
  QA_UNTRUSTED_INGRESS: z.enum(['true', 'false']).default('false'),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  GOOGLE_CLIENT_SECRET: z.string().trim().default(''),
  GOOGLE_REDIRECT_URI: z.url().default('http://localhost:5173/api/auth/google/callback'),
  DATABASE_URL: z.string().regex(/^postgres(?:ql)?:\/\//),
});

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(input: Record<string, unknown>): Environment {
  const parsed = environmentSchema.safeParse(input);
  if (!parsed.success) {
    // Report field names, not potentially secret input values.
    const fields = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid configuration: ${fields.join(', ')}. Run npm run setup.`);
  }
  const env = parsed.data;
  if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
    throw new Error(
      'Configure both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or leave both empty.',
    );
  }
  const web = new URL(env.WEB_ORIGIN);
  const callback = new URL(env.GOOGLE_REDIRECT_URI);
  if (
    web.pathname !== '/' ||
    web.search ||
    web.hash ||
    web.username ||
    web.password ||
    callback.pathname !== '/api/auth/google/callback' ||
    callback.search ||
    callback.hash ||
    callback.username ||
    callback.password
  ) {
    throw new Error(
      'WEB_ORIGIN must be an origin and GOOGLE_REDIRECT_URI must end in /api/auth/google/callback.',
    );
  }
  if (
    env.NODE_ENV === 'production' &&
    (web.protocol !== 'https:' || callback.protocol !== 'https:' || !env.GOOGLE_CLIENT_ID)
  ) {
    throw new Error('Production requires HTTPS and Google OAuth credentials.');
  }
  if (env.NODE_ENV === 'production' && web.origin !== callback.origin) {
    throw new Error(
      'Production requires Google callback and frontend on the same origin. Proxy /api through the frontend host.',
    );
  }
  if (env.QA_UNTRUSTED_INGRESS === 'true') {
    if (
      env.NODE_ENV !== 'production' ||
      !web.hostname.endsWith('.onrender.com') ||
      env.TRUSTED_PROXY_CIDRS.length !== 0
    ) {
      throw new Error(
        'QA_UNTRUSTED_INGRESS requires an onrender.com QA origin and no trusted proxies.',
      );
    }
  }
  if (
    env.NODE_ENV === 'production' &&
    env.TRUSTED_PROXY_CIDRS.length === 0 &&
    env.QA_UNTRUSTED_INGRESS !== 'true'
  ) {
    throw new Error('Production requires explicit TRUSTED_PROXY_CIDRS matching your ingress.');
  }
  return env;
}
