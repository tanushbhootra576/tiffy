import type { ReactNode } from 'react';

const TABS: Array<{ href: string; label: string; match: (path: string) => boolean; icon: ReactNode }> = [
  {
    href: '#/student',
    label: 'Today',
    match: (p) => p === '/student' || p.startsWith('/student/window'),
    icon: <path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9" />,
  },
  {
    href: '#/student/mess',
    label: 'Mess',
    match: (p) => p.startsWith('/student/mess'),
    icon: <><path d="M5 4v6a2 2 0 0 0 4 0V4M7 12v8M17 4c-1.5 1.2-2 3-2 5.5V14h4v-4.5C19 7 18.5 5.2 17 4ZM17 14v6" /></>,
  },
  {
    href: '#/student/discover',
    label: 'Food',
    match: (p) => p.startsWith('/student/discover') || p.startsWith('/student/cart') || p.startsWith('/student/instamart'),
    icon: <><path d="M4 8h16l-1.4 10H5.4L4 8ZM8 8a4 4 0 0 1 8 0" /></>,
  },
  {
    href: '#/student/assistant',
    label: 'AI',
    match: (p) => p.startsWith('/student/assistant'),
    icon: <><path d="M5 5h14v10H9l-4 4V5Z" /><path d="M9 9h6M9 12h3" /></>,
  },
  {
    href: '#/student/orders',
    label: 'Orders',
    match: (p) => p.startsWith('/student/orders') || p.startsWith('/student/pass'),
    icon: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></>,
  },
];

export function StudentTabs({ path }: { path: string }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-[80] border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-14px_30px_-24px_rgba(0,0,0,0.5)] backdrop-blur-md min-[841px]:hidden"
      aria-label="Student app tabs"
    >
      <div className="mx-auto grid max-w-[620px] grid-cols-5 px-1">
        {TABS.map((tab) => {
          const active = tab.match(path);
          return (
            <a
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 py-1.5 text-[10.5px] font-semibold no-underline transition-colors ${
                active ? 'text-accent-ink' : 'text-ink-faint hover:text-ink'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" fill="none" stroke="currentColor" strokeWidth={active ? 2.1 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {tab.icon}
              </svg>
              {tab.label}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
