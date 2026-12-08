'use client';

import { FolderKanban, LogOut, Menu, Monitor, Package, Users, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { signOut } from '@/features/auth/actions';
import { cn } from '@/lib/utils';
import { Logo } from './logo';

const nav = [
  { href: '/projects', label: 'Projects', icon: FolderKanban, ready: true },
  { href: '/design', label: 'Browser design', icon: Monitor, ready: true },
  { href: '#', label: 'Equipment catalog', icon: Package, ready: false },
  { href: '#', label: 'Community designs', icon: Users, ready: false },
];

export function AppSidebar({ displayName }: { displayName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center px-4">
        <Logo />
      </div>
      <nav className="flex-1 space-y-0.5 px-2 py-2">
        {nav.map((item) =>
          item.ready ? (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition',
                pathname.startsWith(item.href)
                  ? 'bg-secondary font-medium'
                  : 'text-muted-foreground hover:bg-secondary/60',
              )}
            >
              <item.icon className="size-4" /> {item.label}
            </Link>
          ) : (
            <span
              key={item.label}
              className="flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground/60"
            >
              <item.icon className="size-4" /> {item.label}
              <span className="ml-auto rounded bg-secondary px-1.5 text-[10px]">Soon</span>
            </span>
          ),
        )}
      </nav>
      <div className="border-t p-3">
        <div className="mb-2 truncate px-1 text-sm font-medium">{displayName}</div>
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-md px-1 py-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex h-14 items-center gap-3 border-b bg-card px-4 md:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open navigation">
          <Menu className="size-5" />
        </button>
        <Logo />
      </div>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-card shadow-lg">
            <button
              type="button"
              className="absolute top-4 right-3"
              onClick={() => setOpen(false)}
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
            {content}
          </aside>
        </div>
      )}
      <aside className="hidden w-60 shrink-0 border-r bg-card md:block">{content}</aside>
    </>
  );
}
