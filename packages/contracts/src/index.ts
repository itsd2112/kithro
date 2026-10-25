import * as z from 'zod/mini';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('aaspaas-api'),
  version: z.string(),
  timestamp: z.iso.datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const readinessResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ready'), database: z.literal('connected') }),
  z.object({ status: z.literal('unavailable'), database: z.literal('unavailable') }),
]);

export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;

export const interestSchema = z.enum(['Study', 'Fitness', 'Sports', 'Learning', 'Hobbies']);
export type Interest = z.infer<typeof interestSchema>;
