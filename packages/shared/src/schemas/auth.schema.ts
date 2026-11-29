import { z } from "zod";

const bcryptPasswordSchema = z
  .string()
  .refine((password) => new TextEncoder().encode(password).length <= 72, "Password must not exceed 72 bytes");

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: bcryptPasswordSchema.pipe(z.string().min(8)),
  name: z.string().trim().min(1).max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: bcryptPasswordSchema.pipe(z.string().min(1)),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
