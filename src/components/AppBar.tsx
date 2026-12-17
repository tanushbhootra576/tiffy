import { useStore } from '../lib/store';
import { fmtDay, fmtTime } from '../lib/time';
import { Icon } from './Icon';

const ROLES = [
  { id: 'student', label: 'Student', href: '#/student' },
  { id: 'ops', label: 'Campus admin', href: '#/ops' },
  { id: 'restaurant', label: 'Restaurant', href: '#/restaurant' },
] as const;

const TAB_BASE =
  'rounded-full px-4 py-[7px] text-center text-[13px] font-semibold whitespace-nowrap no-underline transition-colors max-[840px]:flex-1 max-[840px]:px-2.5 max-[430px]:px-1.5 max-[430px]:text-[12.5px]';
const TAB_IDLE = 'text-ink-soft hover:text-ink';
const TAB_ACTIVE = 'bg-ink text-white shadow-[0_8px_16px_-10px_rgba(18,33,31,0.8)] hover:text-white';

export function AppBar({ path }: { path: string }) {
  const { state, dispatch, toast } = useStore();
  const active = path.startsWith('/ops') ? 'ops' : path.startsWith('/restaurant') ? 'restaurant' : 'student';
  const isStudent = active === 'student';
  const unread = state.notifications.filter((n) => !n.read).length;
  const initials = state.profile.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-[60] border-b border-line bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur-md backdrop-saturate-[1.25]">
      <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-6 py-[11px] max-[840px]:grid-cols-[minmax(0,1fr)_auto] max-[840px]:px-4 max-[840px]:py-2.5">
        <a className="inline-flex min-w-0 items-center gap-[11px] justify-self-start text-ink no-underline" href="#/student" aria-label="Tiffy home">
          <span className="grid h-[31px] w-[31px] shrink-0 place-items-center rounded-[9px] bg-accent font-display text-[19px] leading-none font-bold text-white max-[430px]:h-7 max-[430px]:w-7 max-[430px]:text-[17px]" aria-hidden="true">
            T
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-[21px] leading-none font-semibold tracking-[-0.03em] text-ink max-[430px]:text-[19px]">Tiffy</span>
            <span className="mt-[3px] overflow-hidden text-ellipsis whitespace-nowrap text-[10px] tracking-[0.02em] text-ink-faint max-[840px]:hidden">Your Campus. Your Food. Smarter.</span>
          </span>
        </a>

        <nav
          className="flex gap-0.5 rounded-full border border-line bg-surface-2 p-1 max-[840px]:col-span-full max-[840px]:row-start-2 max-[840px]:w-full"
          aria-label="Switch surface"
        >
          {ROLES.map((r) => (
            <a
              key={r.id}
              href={r.href}
              className={`${TAB_BASE} ${active === r.id ? TAB_ACTIVE : TAB_IDLE}`}
              aria-current={active === r.id ? 'page' : undefined}
            >
              {r.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-[9px] justify-self-end max-sm:gap-[7px]">
          {isStudent ? (
            <>
              <a
                href="#/student/profile"
                className="relative grid h-8 w-8 flex-none place-items-center rounded-full border border-line-strong bg-white text-ink no-underline hover:border-ink"
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              >
                <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6ZM10 19a2 2 0 0 0 4 0" />
                </svg>
                {unread ? <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">{unread}</span> : null}
              </a>
              <a
                href="#/student/profile"
                className="grid h-8 w-8 flex-none place-items-center rounded-full bg-ink text-[11px] font-bold text-white no-underline hover:bg-[#3a3a3a]"
                aria-label="Your profile and preferences"
              >
                {initials}
              </a>
            </>
          ) : null}
          <span className="flex flex-col items-end leading-[1.15] max-[430px]:hidden">
            <span className="text-[10px] font-bold tracking-[0.1em] text-ink-faint uppercase">{fmtDay(state.simNow)}</span>
            <span className="text-[13px] font-bold whitespace-nowrap text-ink tabular-nums">{fmtTime(state.simNow)}</span>
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#f3c59a] bg-accent-wash px-[11px] py-[7px] text-[12px] leading-[1.2] font-bold whitespace-nowrap text-accent-ink transition-colors hover:border-accent hover:bg-accent hover:text-white max-[430px]:hidden"
            onClick={() => {
              dispatch({ type: 'advance', minutes: 10 });
              toast('Campus clock moved forward 10 minutes.', 'info');
            }}
            aria-label="Advance the demo campus clock by 10 minutes"
          >
            <Icon name="clock" size={13} /> +10 min
          </button>
        </div>
      </div>
    </header>
  );
}
