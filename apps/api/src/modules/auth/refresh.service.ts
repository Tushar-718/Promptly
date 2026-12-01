import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../db/client.js";
import { users } from "../../db/schema/users.js";
import { refreshTokens } from "../../db/schema/auth.js";

import { env } from "../../config/env.js";
import { AppError } from "../../lib/errors.js";
import { generateRefreshToken, signAccessToken } from "../../lib/tokens.js";
import { hashToken } from "../../lib/hash.js";

const invalidRefreshToken = () => new AppError(401, "UNAUTHENTICATED", "Invalid refresh token");

type RefreshMeta = {
  userAgent?: string;
  ip?: string;
};

async function revokeTokenFamily(userId: string, familyId: string) {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(eq(refreshTokens.userId, userId), eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)),
    );
}

export async function refreshSession(token: string, meta: RefreshMeta) {
  // 1. Find the token using its hash.
  const tokenHash = hashToken(token);

  const [storedToken] = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash)).limit(1);

  // 2. Unknown token.
  if (!storedToken) {
    throw invalidRefreshToken();
  }

  // 3. Reuse detection: revoke the entire family.
  if (storedToken.revokedAt) {
    await revokeTokenFamily(storedToken.userId, storedToken.familyId);
    throw invalidRefreshToken();
  }

  // 4. Expired token.
  const now = new Date();

  if (storedToken.expiresAt <= now) {
    throw invalidRefreshToken();
  }

  // 5. Read the user's current role.
  const [user] = await db
    .select({
      id: users.id,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, storedToken.userId))
    .limit(1);

  if (!user) {
    throw invalidRefreshToken();
  }

  // Prepare the replacement token before the transaction.
  const newRefreshToken = generateRefreshToken();
  const newRefreshTokenId = randomUUID();
  const newTokenHash = hashToken(newRefreshToken);

  const newExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  // 6. Atomically claim the old token and insert its replacement.
  const claimed = await db.transaction(async (tx) => {
    const updated = await tx
      .update(refreshTokens)
      .set({
        revokedAt: now,
        replacedById: newRefreshTokenId,
      })
      .where(
        and(
          eq(refreshTokens.id, storedToken.id),
          eq(refreshTokens.userId, storedToken.userId),
          isNull(refreshTokens.revokedAt),
        ),
      )
      .returning({ id: refreshTokens.id });

    // Another request may have claimed this token first.
    if (updated.length === 0) {
      return false;
    }

    await tx.insert(refreshTokens).values({
      id: newRefreshTokenId,
      userId: storedToken.userId,
      tokenHash: newTokenHash,
      familyId: storedToken.familyId,
      expiresAt: newExpiresAt,
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
    });

    return true;
  });

  // Important: this is OUTSIDE the transaction.
  // The family revocation must commit, not be rolled back by a thrown error.
  if (!claimed) {
    await revokeTokenFamily(storedToken.userId, storedToken.familyId);
    throw invalidRefreshToken();
  }

  // 7. Return the new access and refresh tokens.
  const accessToken = signAccessToken(user.id, user.role);

  return {
    accessToken,
    refreshToken: newRefreshToken,
  };
}
