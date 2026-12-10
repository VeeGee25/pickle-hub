'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/reports', label: 'Reports' },
  { href: '/deals', label: 'Deals & disputes' },
  { href: '/users', label: 'Users' },
  { href: '/listings', label: 'Listings' },
  { href: '/reviews', label: 'Reviews' },
  { href: '/catalog', label: 'Catalog' },
  { href: '/audit', label: 'Audit log' },
] as const;

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-0.5 px-2">
      {LINKS.map(({ href, label }) => {
        const active = href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-md px-3 py-2 text-sm ${active ? 'bg-accent/50 font-semibold text-primary' : 'text-foreground hover:bg-background'}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
