import { useStore } from '../../lib/store';
import { CAMPUS_NAME, GATES, HOSTELS, getGate, getHostel } from '../../lib/seed';
import type { DietPref, SpicePref } from '../../lib/types';
import { fmtDay, fmtTime } from '../../lib/time';
import { Icon, type IconName } from '../../components/Icon';
import { Pill } from '../../components/ui';

const FIELD = 'w-full rounded-xl border border-line-strong bg-white px-3 py-2 text-[13px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';
const LABEL = 'mb-1 block text-[10.5px] font-bold tracking-[0.1em] text-ink-faint uppercase';
const TOGGLE_ROW = 'flex items-center justify-between gap-3 border-t border-line py-2.5 text-[12.5px] first:border-t-0';
const KIND_ICON: Record<string, IconName> = { window: 'clock', order: 'receipt', vote: 'vote', drop: 'pin', system: 'sparkles' };

export function Profile() {
  const { state, dispatch, toast } = useStore();
  const profile = state.profile;
  const hostel = getHostel(profile.hostelId);
  const gate = getGate(profile.gateId);
  const unread = state.notifications.filter((n) => !n.read).length;

  function update(patch: Partial<typeof profile>, message?: string) {
    dispatch({ type: 'set_prefs', patch });
    if (message) toast(message);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Profile · {CAMPUS_NAME}</p>
          <h1>Your campus, your rules.</h1>
          <p className="page-sub">Dietary preferences, hostel base, notifications and the demo session live here.</p>
        </div>
        <Pill tone={unread ? 'accent' : 'ok'}>{unread ? `${unread} unread` : 'All caught up'}</Pill>
      </div>

      <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] items-start gap-4 max-[900px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="relative overflow-hidden rounded-[20px] bg-[radial-gradient(120%_120%_at_100%_0%,#3b3b3b_0%,#262626_56%,#191919_100%)] p-5 text-white">
            <div className="pointer-events-none absolute -top-6 -right-4 text-white opacity-[0.08]" aria-hidden="true">
              <Icon name="qr" size={140} />
            </div>
            <div className="relative z-[1] flex items-center gap-3.5">
              <span className="grid h-14 w-14 flex-none place-items-center rounded-full bg-accent font-display text-[22px] font-semibold text-white">
                {profile.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-[1.5rem] text-white">{profile.name}</h2>
                <p className="text-[12.5px] text-[#c9c9c9]">{profile.year} · {hostel.name}</p>
              </div>
              <span className="ml-auto flex-none rounded-full border border-white/25 px-2.5 py-1 text-[10.5px] font-semibold">Campus verified</span>
            </div>
            <dl className="relative z-[1] mt-4 grid grid-cols-2 gap-2.5 border-t border-white/15 pt-3.5 text-[11.5px]">
              <div><dt className="text-[9.5px] font-bold tracking-[0.12em] text-[#ffb37a] uppercase">Mobile</dt><dd className="mt-0.5 font-semibold text-white">{profile.phone}</dd></div>
              <div><dt className="text-[9.5px] font-bold tracking-[0.12em] text-[#ffb37a] uppercase">Gate</dt><dd className="mt-0.5 font-semibold text-white">{gate.name}</dd></div>
              <div><dt className="text-[9.5px] font-bold tracking-[0.12em] text-[#ffb37a] uppercase">Diet</dt><dd className="mt-0.5 font-semibold text-white">{profile.dietary === 'nonveg' ? 'No restriction' : profile.dietary[0].toUpperCase() + profile.dietary.slice(1)}</dd></div>
              <div><dt className="text-[9.5px] font-bold tracking-[0.12em] text-[#ffb37a] uppercase">Walk to gate</dt><dd className="mt-0.5 font-semibold text-white">{hostel.walkMin} min</dd></div>
            </dl>
          </section>

          <section className="card" aria-labelledby="prefs-title">
            <div className="card-head">
              <div>
                <p className="overline">Preferences</p>
                <h2 id="prefs-title">Food profile</h2>
              </div>
              <span className="fine">Saved on this device</span>
            </div>
            <div className="grid grid-cols-2 gap-3 max-[520px]:grid-cols-1">
              <div>
                <label className={LABEL} htmlFor="hostel">Hostel</label>
                <select id="hostel" className={FIELD} value={profile.hostelId} onChange={(e) => {
                  const h = getHostel(e.target.value);
                  update({ hostelId: h.id, gateId: h.gateId }, `Base changed to ${h.name}. CampusDrop now routes to ${getGate(h.gateId).name}.`);
                }}>
                  {HOSTELS.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LABEL} htmlFor="gate">Pickup gate</label>
                <select id="gate" className={FIELD} value={profile.gateId} onChange={(e) => update({ gateId: e.target.value }, `Pickup gate set to ${getGate(e.target.value).name}.`)}>
                  {GATES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LABEL} htmlFor="diet">Dietary preference</label>
                <select id="diet" className={FIELD} value={profile.dietary} onChange={(e) => update({ dietary: e.target.value as DietPref }, 'Dietary preference saved. Recommendations will respect it.')}>
                  <option value="veg">Vegetarian</option>
                  <option value="nonveg">No restriction</option>
                  <option value="vegan">Vegan</option>
                  <option value="jain">Jain</option>
                </select>
              </div>
              <div>
                <label className={LABEL} htmlFor="spice">Spice comfort</label>
                <select id="spice" className={FIELD} value={profile.spice} onChange={(e) => update({ spice: e.target.value as SpicePref })}>
                  <option value="mild">Mild</option>
                  <option value="medium">Medium</option>
                  <option value="spicy">Spicy</option>
                </select>
              </div>
            </div>
            <p className="fine mt-3">Changing hostel also re-routes your CampusDrop gate. Votes you already cast stay in the aggregate; your own vote is one per meal.</p>
          </section>

          <section className="card" aria-labelledby="notif-prefs">
            <p className="overline">Notifications</p>
            <h2 id="notif-prefs" className="text-[1.35rem]">What should Tiffy ping you about?</h2>
            <div className="mt-2">
              {([
                ['windows', 'Smart Meal Windows', 'When a window opens or is about to close'],
                ['orders', 'Order updates', 'Kitchen accepted, ready, and in the CampusDrop wave'],
                ['votes', 'Mess Pulse reminders', 'When your meal is missing a vote'],
                ['drop', 'Pickup handoffs', 'When the wave is at your gate or locker'],
              ] as const).map(([key, label, body]) => (
                <div key={key} className={TOGGLE_ROW}>
                  <span className="min-w-0"><b className="block text-[12.5px] font-semibold">{label}</b><span className="text-[11.5px] text-ink-faint">{body}</span></span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={profile.notifications[key]}
                    aria-label={label}
                    className={`relative h-6 w-11 flex-none cursor-pointer rounded-full border-0 transition-colors ${profile.notifications[key] ? 'bg-ok' : 'bg-line-strong'}`}
                    onClick={() => update({ notifications: { ...profile.notifications, [key]: !profile.notifications[key] } })}
                  >
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${profile.notifications[key] ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="card" aria-labelledby="inbox-title">
            <div className="card-head">
              <div>
                <p className="overline">Inbox</p>
                <h2 id="inbox-title">Notifications</h2>
              </div>
              {unread ? <button type="button" className="text-link cursor-pointer border-0 bg-transparent p-0 text-[12px]" onClick={() => dispatch({ type: 'mark_notifications_read' })}>Mark all read</button> : null}
            </div>
            <ul>
              {state.notifications.slice(0, 8).map((n) => (
                <li key={n.id} className={`flex gap-2.5 border-t border-line py-2.5 first:border-t-0 first:pt-0 ${n.read ? '' : 'bg-accent-wash/40'}`}>
                  <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-surface-2 text-ink-soft" aria-hidden="true">
                    <Icon name={KIND_ICON[n.kind] ?? 'sparkles'} size={14} />
                  </span>
                  <span className="min-w-0">
                    <b className={`block text-[12.5px] leading-[1.35] ${n.read ? 'font-semibold text-ink-soft' : 'font-bold text-ink'}`}>{n.title}</b>
                    <span className="mt-0.5 block text-[11.5px] leading-[1.45] text-ink-soft">{n.body}</span>
                    <span className="mt-0.5 block text-[10.5px] text-ink-faint">{fmtDay(n.ts)}, {fmtTime(n.ts)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <p className="overline">Demo session</p>
            <h2 className="mt-1 text-[1.3rem]">Simulated services</h2>
            <ul className="mt-2 flex flex-col gap-1.5 text-[12px] leading-[1.45] text-ink-soft">
              <li className="flex justify-between gap-2"><span>Auth</span><b className="text-ink">Local demo (Supabase-ready)</b></li>
              <li className="flex justify-between gap-2"><span>Swiggy Food</span><b className="text-ink">Mock MCP</b></li>
              <li className="flex justify-between gap-2"><span>Instamart</span><b className="text-ink">Mock MCP</b></li>
              <li className="flex justify-between gap-2"><span>Push</span><b className="text-ink">In-app (Expo-ready)</b></li>
              <li className="flex justify-between gap-2"><span>Analytics</span><b className="text-ink">Local (PostHog-ready)</b></li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn btn-ghost btn-sm" href="#/student/assistant">Ask Tiffy AI</a>
              <button
                type="button"
                className="btn btn-ghost btn-sm text-risk"
                onClick={() => {
                  dispatch({ type: 'reset' });
                  toast('Demo reset. Onboarding will start again.', 'info');
                  window.location.hash = '/student';
                }}
              >
                Reset demo data
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
