"use client";

import { loginSchema } from "@promptly/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormField } from "@/components/auth/form-field";
import { useLogin } from "@/hooks/use-auth";
import { toFieldErrors, type FieldErrors } from "@/lib/form-errors";
import { SlowHint } from "@/components/layout/slow-hint";
import { useSlowPending } from "@/hooks/use-slow-pending";

export function LoginForm() {
  const router = useRouter();
  const login = useLogin();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const slow = useSlowPending(login.isPending);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const result = loginSchema.safeParse({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });

    if (!result.success) {
      setFieldErrors(toFieldErrors(result.error.issues));
      return;
    }

    setFieldErrors({});
    login.mutate(result.data, { onSuccess: () => router.replace("/") });
  }

  return (
    <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormField label="Email" name="email" type="email" autoComplete="email" error={fieldErrors.email} />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        error={fieldErrors.password}
      />

      {login.error && (
        <p role="alert" className="text-sm text-red-600">
          {login.error.message}
        </p>
      )}

      <button
        type="submit"
        disabled={login.isPending}
        className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {login.isPending ? "Signing in…" : "Sign in"}
      </button>

      <SlowHint show={slow} />

      <p className="text-center text-sm text-neutral-600">
        No account?{" "}
        <Link href="/register" className="font-medium underline">
          Create one
        </Link>
      </p>
    </form>
  );
}
