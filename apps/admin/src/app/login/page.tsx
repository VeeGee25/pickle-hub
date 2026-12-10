import Image from 'next/image';
import { Suspense } from 'react';
import { LoginForm } from './LoginForm';

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-8 shadow-sm">
        <Image src="/logo.svg" alt="Pickle Hub" width={160} height={47} priority />
        <h1 className="mt-4 text-xl font-bold text-primary">Admin sign in</h1>
        <p className="mb-6 mt-1 text-sm text-muted">
          Use your Pickle Hub email and password. Only admin accounts can sign in.
        </p>
        <Suspense fallback={<LoginForm />}>
          <LoginFormWithNotice searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginFormWithNotice({ searchParams }: { searchParams: PageProps<'/login'>['searchParams'] }) {
  const { error } = await searchParams;
  return <LoginForm notice={error === 'not-admin' ? 'This account is not a Pickle Hub admin.' : undefined} />;
}
