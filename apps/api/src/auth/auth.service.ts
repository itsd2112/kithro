import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  HttpException,
} from '@nestjs/common';
import { AuthRepository } from './auth.repository.js';
import { GoogleService, hashToken, randomToken } from './google.service.js';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const validToken = (value: unknown): value is string =>
  typeof value === 'string' && TOKEN_PATTERN.test(value);

@Injectable()
export class AuthService {
  // Only rate-limit login creation; HTTP liveness never touches this state or DB.
  private readonly attempts = new Map<string, { count: number; expires: number }>();
  constructor(
    readonly google: GoogleService,
    private readonly repository: AuthRepository,
  ) {}
  async startLogin(ip: string) {
    if (!this.google.configured)
      throw new ServiceUnavailableException('Google sign-in is not configured yet.');
    const now = Date.now();
    for (const [key, value] of this.attempts) if (value.expires <= now) this.attempts.delete(key);
    const key = hashToken(ip);
    const attempt = this.attempts.get(key) ?? { count: 0, expires: now + 600_000 };
    if (attempt.count >= 10 || (!this.attempts.has(key) && this.attempts.size >= 5_000))
      throw new HttpException('Please wait before trying Google sign-in again.', 429);
    attempt.count++;
    this.attempts.set(key, attempt);
    const state = randomToken(),
      browser = randomToken(),
      nonce = randomToken(),
      codeVerifier = randomToken();
    try {
      await this.repository.beginLogin({
        stateHash: hashToken(state),
        browserHash: hashToken(browser),
        nonce,
        codeVerifier,
        expiresAt: new Date(now + 600_000),
      });
    } catch {
      throw new ServiceUnavailableException('Sign-in is temporarily unavailable.');
    }
    return { browser, url: this.google.authorizationUrl(state, nonce, codeVerifier) };
  }
  async finishLogin(state: unknown, code: unknown, browser: unknown, previousSession?: string) {
    if (
      !validToken(state) ||
      !validToken(browser) ||
      typeof code !== 'string' ||
      !code ||
      code.length > 4096
    )
      throw new UnauthorizedException('Login could not be verified.');
    const transaction = await this.repository.consumeLogin(hashToken(state), hashToken(browser));
    if (!transaction) throw new UnauthorizedException('Login expired or could not be verified.');
    const identity = await this.google.exchange(code, transaction.codeVerifier, transaction.nonce);
    const token = randomToken();
    await this.repository.establishSession(
      identity,
      hashToken(token),
      randomToken(),
      new Date(Date.now() + 7 * 86400_000),
      validToken(previousSession) ? hashToken(previousSession) : undefined,
    );
    return token;
  }
  async session(token: unknown) {
    if (!validToken(token)) return null;
    try {
      return await this.repository.getSession(hashToken(token));
    } catch {
      throw new ServiceUnavailableException('Your account could not be loaded. Please try again.');
    }
  }
}
