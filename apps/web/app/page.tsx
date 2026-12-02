"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useLogout } from "@/hooks/use-auth";

// Temporary page: it proves login works. It becomes the assistant screen next.
export default function HomePage() {
  const router = useRouter();
  const { data: user, isPending, error } = useAuth();
  const logout = useLogout();

  if (error) {
    return <main className="p-8 text-red-600">{error.message}</main>;
  }

  if (isPending) {
    return <main className="p-8 text-neutral-500">Loading…</main>;
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-2xl space-y-3 p-8">
        <h1 className="text-3xl font-bold">Promptly</h1>
        <p>
          <Link href="/login" className="underline cursor-pointer">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/register" className="underline cursor-pointer">
            create an account
          </Link>
          .
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-3 p-8">
      <h1 className="text-3xl font-bold">Promptly</h1>
      <p>
        Signed in as <strong>{user.name}</strong> ({user.email})
      </p>
      <button
        onClick={() => logout.mutate(undefined, { onSettled: () => router.replace("/login") })}
        className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
      >
        Sign out
      </button>
    </main>
  );
}
