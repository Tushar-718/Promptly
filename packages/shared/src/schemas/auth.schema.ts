import { z } from "zod";

const bcryptPasswordSchema = z
  .string()
  .refine((password) => new TextEncoder().encode(password).length <= 72, "Password must not exceed 72 bytes");

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(254, "Email is too long")),
  password: bcryptPasswordSchema.pipe(z.string().min(8, "Password must be at least 8 characters")),
  name: z.string().trim().min(1, "Enter your name").max(100, "Name is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(254, "Email is too long")),
  password: bcryptPasswordSchema.pipe(z.string().min(1, "Enter your password")),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
