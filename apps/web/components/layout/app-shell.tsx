"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { SlowHint } from "@/components/layout/slow-hint";
import { useSlowPending } from "@/hooks/use-slow-pending";

// Guards the signed-in pages and draws the header around them.
// The real security check is always done by the API.
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: user, isPending, error } = useAuth();
  const logout = useLogout();
  const slow = useSlowPending(isPending);

  useEffect(() => {
    if (user === null) router.replace("/login");
  }, [user, router]);

  if (error) {
    return <main className="p-8 text-red-600">{error.message}</main>;
  }

  if (isPending || !user) {
    return (
      <main className="space-y-2 p-8 text-neutral-500">
        <p>Loading…</p>
        <SlowHint show={slow} />
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <span className="font-bold">Promptly</span>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-neutral-600">{user.name}</span>
            <button
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="rounded-md border border-neutral-300 px-3 py-1.5 disabled:opacity-50"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}
