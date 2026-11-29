import { eq } from "drizzle-orm";

import { AppError } from "../../lib/errors.js";
import { db } from "../../db/client.js";
import { users } from "../../db/schema/users.js";

export async function getUserById(userId: string) {
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError(401, "UNAUTHENTICATED", "User no longer exists");
  }

  return user;
}
