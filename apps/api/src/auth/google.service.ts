import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client, CodeChallengeMethod, type TokenPayload } from 'google-auth-library';
import { createHash, randomBytes } from 'node:crypto';
import type { Environment } from '../config/environment.js';

export type GoogleIdentity = { subject: string; email: string; displayName: string };

export function validateGoogleIdentity(
  payload: TokenPayload | undefined,
  nonce: string,
): GoogleIdentity {
  if (
    !payload ||
    payload.nonce !== nonce ||
    !payload.sub ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    throw new UnauthorizedException('Google identity could not be verified.');
  }
  // Google sub, never an email address, is the stable account identifier.
  return {
    subject: payload.sub,
    email: payload.email,
    displayName:
      (payload.name || 'New neighbour')
        .replace(/[\p{Cc}<>]/gu, '')
        .trim()
        .slice(0, 80) || 'New neighbour',
  };
}

@Injectable()
export class GoogleService {
  private readonly client: OAuth2Client;
  readonly configured: boolean;
  readonly redirectUri: string;
  private readonly clientId: string;
  constructor(config: ConfigService<Environment, true>) {
    this.clientId = config.get('GOOGLE_CLIENT_ID', { infer: true });
    this.redirectUri = config.get('GOOGLE_REDIRECT_URI', { infer: true });
    const secret = config.get('GOOGLE_CLIENT_SECRET', { infer: true });
    this.configured = Boolean(this.clientId && secret);
    this.client = new OAuth2Client({
      clientId: this.clientId,
      clientSecret: secret,
      redirectUri: this.redirectUri,
      transporterOptions: { timeout: 10_000, retry: false },
    });
  }
  authorizationUrl(state: string, nonce: string, verifier: string): string {
    return this.client.generateAuthUrl({
      scope: ['openid', 'email', 'profile'],
      access_type: 'online',
      prompt: 'select_account',
      state,
      nonce,
      code_challenge_method: CodeChallengeMethod.S256,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
  }
  async exchange(code: string, verifier: string, nonce: string): Promise<GoogleIdentity> {
    const { tokens } = await this.client.getToken({
      code,
      codeVerifier: verifier,
      redirect_uri: this.redirectUri,
    });
    if (!tokens.id_token) throw new UnauthorizedException('Google did not return an identity.');
    // The official verifier checks signature, issuer, audience and expiry.
    const ticket = await this.client.verifyIdToken({
      idToken: tokens.id_token,
      audience: this.clientId,
    });
    // Access/refresh/ID tokens are never persisted or returned to the browser.
    return validateGoogleIdentity(ticket.getPayload(), nonce);
  }
}
export const randomToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (value: string): string =>
  createHash('sha256').update(value).digest('hex');
