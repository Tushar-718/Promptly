import { type LoginInput, type RegisterInput } from "@promptly/shared";
import { db } from "../../db/client.js";
import { hashPassword, hashToken, verifyPassword } from "../../lib/hash.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../lib/errors.js";
import { generateRefreshToken, signAccessToken } from "../../lib/tokens.js";
import { randomUUID } from "crypto";
import { env } from "../../config/env.js";
import { refreshTokens } from "../../db/schema/auth.js";
import { and, eq, isNull } from "drizzle-orm";

// Generate this only once when the module loads.
const dummyHashPromise = hashPassword("dummy-password");

export async function register(input: RegisterInput) {
  try {
    // 1. Hash password
    const passwordHash = await hashPassword(input.password);

    // 2. Insert user
    const [user] = await db
      .insert(users)
      .values({
        email: input.email,
        name: input.name,
        passwordHash,
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
      });

    // 3. Ensure user was created
    if (!user) {
      throw new Error("User registration failed");
    }

    // 4. Return safe user fields only
    return user;
  } catch (error) {
    // 5. Detect duplicate email
    const code = (error as { cause?: { code?: string } }).cause?.code;

    if (code === "23505") {
      throw new AppError(409, "CONFLICT", "Email is already registered");
    }

    // 6. Preserve unexpected errors
    throw error;
  }
}

export async function login(input: LoginInput, meta: { userAgent?: string; ip?: string }) {
  // 1. Find user by email.
  const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);

  // 2. Always perform bcrypt verification.
  // If the user/hash doesn't exist, use a real dummy bcrypt hash.
  const hashToVerify = user?.passwordHash || (await dummyHashPromise);

  const passwordMatches = await verifyPassword(input.password, hashToVerify);

  // 3. Return the same error for every invalid login.
  if (!user || !user.passwordHash || !passwordMatches) {
    throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
  }

  // 4. Generate access and refresh tokens.
  const accessToken = signAccessToken(user.id, user.role);
  const refreshToken = generateRefreshToken();

  // 5. Generate a new family ID for this login session.
  const familyId = randomUUID();

  // 6. Hash refresh token before storing it.
  const tokenHash = hashToken(refreshToken);

  // 7. Calculate refresh-token expiry.
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  // 8. Save refresh-token record in PostgreSQL.
  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash,
    familyId,
    expiresAt,
    userAgent: meta.userAgent ?? null,
    ip: meta.ip ?? null,
  });

  // 9. Return only safe user fields and the tokens.
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    accessToken,
    refreshToken,
  };
}

export async function logout(refreshToken: string) {
  const tokenHash = hashToken(refreshToken);

  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)));
}
