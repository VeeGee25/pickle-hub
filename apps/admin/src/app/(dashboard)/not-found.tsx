import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="max-w-xl">
      <h1 className="text-lg font-semibold text-primary">Not found</h1>
      <p className="mt-2 text-sm text-muted">It may have been deleted, or the link is wrong.</p>
      <Link href="/" className="mt-4 inline-block text-sm text-primary underline">
        Back to the overview
      </Link>
    </div>
  );
}
