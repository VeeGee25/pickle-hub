import Image from 'next/image';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { requireAdmin } from '@/lib/auth';
import { NavLinks } from './NavLinks';
import { signOut } from './actions';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-border bg-surface">
        <Link href="/" className="flex flex-col gap-1 px-4 py-5">
          <Image src="/logo.svg" alt="Pickle Hub" width={140} height={41} priority />
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Admin</span>
        </Link>
        <Suspense fallback={null}>
          <NavLinks />
        </Suspense>
        <div className="mt-auto border-t border-border p-4">
          <Suspense fallback={<p className="text-xs text-muted">Checking access…</p>}>
            <SignedInAs />
          </Suspense>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-8">{children}</main>
    </div>
  );
}

async function SignedInAs() {
  const admin = await requireAdmin();
  return (
    <div className="flex flex-col gap-2 text-xs">
      <div>
        <p className="font-medium text-foreground">{admin.name}</p>
        <p className="truncate text-muted">{admin.email}</p>
      </div>
      <form action={signOut}>
        <button type="submit" className="text-primary underline">
          Sign out
        </button>
      </form>
    </div>
  );
}
