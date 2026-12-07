// PHASE 5: replaced by the authenticated dashboard (login, moderation, analytics).
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 p-8">
      <span className="w-fit rounded-full bg-accent px-3 py-1 text-sm font-semibold text-primary">Pickle Hub</span>
      <h1 className="text-3xl font-bold text-primary">Admin dashboard</h1>
      <p className="text-muted">
        The administrator dashboard is under construction. Sign-in, moderation tools and analytics arrive in a later
        release.
      </p>
    </main>
  );
}
