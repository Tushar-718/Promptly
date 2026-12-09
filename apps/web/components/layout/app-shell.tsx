"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { SlowHint } from "@/components/layout/slow-hint";
import { useSlowPending } from "@/hooks/use-slow-pending";

const NAV_LINKS = [
  { href: "/assistant", label: "Assistant" },
  { href: "/resume", label: "Resume review" },
  { href: "/documents", label: "Documents" },
] as const;

// Guards the signed-in pages and draws the header around them.
// The real security check is always done by the API.
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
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
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-5">
            <span className="font-bold">Promptly</span>
            <nav aria-label="Main" className="flex gap-3 text-sm sm:gap-4">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={pathname.startsWith(link.href) ? "page" : undefined}
                  className="whitespace-nowrap text-neutral-600 hover:text-neutral-900 aria-[current=page]:font-medium aria-[current=page]:text-neutral-900 aria-[current=page]:underline aria-[current=page]:underline-offset-4"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-neutral-600 sm:inline">{user.name}</span>
            <button
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="whitespace-nowrap rounded-md border border-neutral-300 px-3 py-1.5 disabled:opacity-50"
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
