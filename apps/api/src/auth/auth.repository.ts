import { normalizeProfilePreference } from './profile-preferences.js';
import { Injectable } from '@nestjs/common';
import { and, eq, gt, lt, isNull } from 'drizzle-orm';
import { accountProfileSchema, ageInYears, type ProfileInput } from '@aaspaas/contracts';
import { DatabaseService } from '../database/database.service.js';
import { accounts, profiles, sessions, oauthTransactions } from '../database/schema.js';
import type { GoogleIdentity } from './google.service.js';

@Injectable()
export class AuthRepository {
  constructor(private readonly database: DatabaseService) {}
  async beginLogin(input: typeof oauthTransactions.$inferInsert) {
    await this.database.db.transaction(async (tx) => {
      await tx.delete(oauthTransactions).where(lt(oauthTransactions.expiresAt, new Date()));
      await tx.insert(oauthTransactions).values(input);
    });
  }
  async consumeLogin(stateHash: string, browserHash: string) {
    const [login] = await this.database.db
      .delete(oauthTransactions)
      .where(
        and(
          eq(oauthTransactions.stateHash, stateHash),
          eq(oauthTransactions.browserHash, browserHash),
          gt(oauthTransactions.expiresAt, new Date()),
        ),
      )
      .returning();
    return login;
  }
  async establishSession(
    identity: GoogleIdentity,
    tokenHash: string,
    csrfToken: string,
    expiresAt: Date,
    previousHash?: string,
  ) {
    return this.database.db.transaction(async (tx) => {
      const [account] = await tx
        .insert(accounts)
        .values({ googleSubject: identity.subject, email: identity.email })
        .onConflictDoUpdate({ target: accounts.googleSubject, set: { email: identity.email } })
        .returning();
      if (!account || account.suspendedAt) throw new Error('Account unavailable.');
      await tx
        .insert(profiles)
        .values({ accountId: account.id, displayName: identity.displayName })
        .onConflictDoNothing();
      if (previousHash) await tx.delete(sessions).where(eq(sessions.tokenHash, previousHash));
      await tx.delete(sessions).where(lt(sessions.expiresAt, new Date()));
      await tx.insert(sessions).values({ tokenHash, csrfToken, expiresAt, accountId: account.id });
      return account.id;
    });
  }
  async getSession(tokenHash: string) {
    const [row] = await this.database.db
      .select({
        id: accounts.id,
        email: accounts.email,
        displayName: profiles.displayName,
        birthDate: profiles.birthDate,
        gender: profiles.gender,
        connectionPreference: profiles.connectionPreference,
        discoverable: profiles.discoverable,
        connectionPurpose: profiles.connectionPurpose,
        locality: profiles.locality,
        district: profiles.district,
        interests: profiles.interests,
        specificInterests: profiles.specificInterests,
        onboardedAt: profiles.onboardedAt,
        csrfToken: sessions.csrfToken,
      })
      .from(sessions)
      .innerJoin(accounts, eq(accounts.id, sessions.accountId))
      .innerJoin(profiles, eq(profiles.accountId, accounts.id))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          gt(sessions.expiresAt, new Date()),
          isNull(accounts.suspendedAt),
        ),
      )
      .limit(1);
    if (!row) return null;
    const { csrfToken, onboardedAt, ...user } = row;
    const age = ageInYears(user.birthDate);
    return {
      user: accountProfileSchema.parse({
        ...user,
        age,
        discoverable: age !== null && age >= 18 && user.discoverable,
        connectionPreference: age !== null && age >= 18 ? user.connectionPreference : null,
        onboarded: Boolean(onboardedAt) && age !== null && age >= 18,
      }),
      csrfToken,
    };
  }
  async saveProfile(accountId: string, profile: ProfileInput) {
    await this.database.db.transaction(async (tx) => {
      // Serialize birthday/preference edits so concurrent requests cannot leave
      // an adult-only preference on an ineligible profile.
      const [current] = await tx
        .select({
          birthDate: profiles.birthDate,
          specificInterests: profiles.specificInterests,
          connectionPreference: profiles.connectionPreference,
          discoverable: profiles.discoverable,
          connectionPurpose: profiles.connectionPurpose,
        })
        .from(profiles)
        .where(eq(profiles.accountId, accountId))
        .for('update');
      if (!current) throw new Error('Profile no longer exists.');
      const values = normalizeProfilePreference(profile, current);
      await tx
        .update(profiles)
        .set({ ...values, onboardedAt: new Date(), updatedAt: new Date() })
        .where(eq(profiles.accountId, accountId));
    });
  }
  async deleteSession(tokenHash: string) {
    await this.database.db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }
}
