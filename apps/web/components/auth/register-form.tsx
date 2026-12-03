"use client";

import { registerSchema } from "@promptly/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormField } from "@/components/auth/form-field";
import { useRegister } from "@/hooks/use-auth";
import { toFieldErrors, type FieldErrors } from "@/lib/form-errors";
import { useSlowPending } from "@/hooks/use-slow-pending";
import { SlowHint } from "@/components/layout/slow-hint";

export function RegisterForm() {
  const router = useRouter();
  const register = useRegister();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const slow = useSlowPending(register.isPending);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const result = registerSchema.safeParse({
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });

    if (!result.success) {
      setFieldErrors(toFieldErrors(result.error.issues));
      return;
    }

    setFieldErrors({});
    register.mutate(result.data, { onSuccess: () => router.replace("/") });
  }

  return (
    <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormField label="Name" name="name" autoComplete="name" error={fieldErrors.name} />
      <FormField label="Email" name="email" type="email" autoComplete="email" error={fieldErrors.email} />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        error={fieldErrors.password}
      />

      {register.error && (
        <p role="alert" className="text-sm text-red-600">
          {register.error.message}
        </p>
      )}

      <button
        type="submit"
        disabled={register.isPending}
        className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {register.isPending ? "Creating account…" : "Create account"}
      </button>

      <SlowHint show={slow} />

      <p className="text-center text-sm text-neutral-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
