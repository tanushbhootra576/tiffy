import { useState } from 'react';
import { useStore } from '../../lib/store';
import { CAMPUS_NAME, DEFAULT_PROFILE, GATES, HOSTELS, getGate, getHostel } from '../../lib/seed';
import type { DietPref, SpicePref } from '../../lib/types';
import { FoodArt } from '../../components/FoodArt';
import { Icon, type IconName } from '../../components/Icon';

const FIELD = 'w-full rounded-xl border border-line-strong bg-white px-3 py-2.5 font-ui text-[14px] text-ink placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';
const LABEL = 'mb-1.5 block text-[11px] font-bold tracking-[0.1em] text-ink-faint uppercase';
const CHOICE = 'cursor-pointer rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors';
const CHOICE_ON = 'border-ink bg-ink text-white';
const CHOICE_OFF = 'border-line-strong bg-white text-ink-soft hover:border-ink hover:text-ink';

const STEPS = ['Sign in', 'Campus', 'Tastes'] as const;

const HIGHLIGHTS: Array<{ icon: IconName; title: string; note: string }> = [
  { icon: 'utensils', title: 'Mess Pulse', note: 'Vote daily' },
  { icon: 'chart', title: 'Demand AI', note: 'Skip forecast' },
  { icon: 'qr', title: 'CampusDrop', note: 'One-time pass' },
];

const DIETS: Array<{ id: DietPref; label: string; note: string }> = [
  { id: 'veg', label: 'Vegetarian', note: 'Veg dishes and egg-free combos' },
  { id: 'nonveg', label: 'No restriction', note: 'Veg and non-veg both' },
  { id: 'vegan', label: 'Vegan', note: 'No dairy or egg' },
  { id: 'jain', label: 'Jain', note: 'No root vegetables, egg or meat' },
];

export function Onboarding() {
  const { state, dispatch, toast } = useStore();
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState(state.profile.phone || DEFAULT_PROFILE.phone);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [name, setName] = useState(state.profile.name || DEFAULT_PROFILE.name);
  const [year, setYear] = useState(state.profile.year || DEFAULT_PROFILE.year);
  const [hostelId, setHostelId] = useState(state.profile.hostelId || DEFAULT_PROFILE.hostelId);
  const [gateId, setGateId] = useState(state.profile.gateId || DEFAULT_PROFILE.gateId);
  const [dietary, setDietary] = useState<DietPref>(state.profile.dietary || 'veg');
  const [spice, setSpice] = useState<SpicePref>(state.profile.spice || 'medium');

  const hostel = getHostel(hostelId);
  const hostelGate = getGate(hostel.gateId);

  function finish(profile = {
    name, phone, year, hostelId, gateId, dietary, spice,
    notifications: { ...DEFAULT_PROFILE.notifications },
  }) {
    dispatch({ type: 'complete_onboarding', profile });
    toast(`Welcome to Tiffy, ${profile.name.split(' ')[0]}. Your campus is ready.`);
    if (window.location.hash !== '#/student') window.location.hash = '/student';
  }

  function sendOtp() {
    if (phone.replace(/\D/g, '').length < 10) {
      setOtpError('Enter a 10-digit mobile number.');
      return;
    }
    setOtpError('');
    setOtpSent(true);
    setOtp('123456');
  }

  function verify() {
    if (otp !== '123456') {
      setOtpError('That code does not match. The demo OTP is 123456.');
      return;
    }
    setOtpError('');
    setStep(1);
  }

  const title = step === 0 ? 'Sign in to your campus' : step === 1 ? 'Pick your campus base' : 'Tune your food profile';

  return (
    <div className="mx-auto grid max-w-[1040px] grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] items-stretch gap-5 max-[900px]:grid-cols-1">
      <section className="relative hidden overflow-hidden rounded-[24px] bg-[radial-gradient(130%_120%_at_100%_0%,#3a3a3a_0%,#232323_52%,#171717_100%)] p-8 text-white shadow-[0_36px_70px_-40px_rgba(0,0,0,0.8)] min-[901px]:flex min-[901px]:flex-col min-[901px]:justify-between">
        <div className="pointer-events-none absolute inset-0 [background-image:radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(180deg,rgba(0,0,0,0.9),transparent_82%)]" />
        <div className="relative z-[1]">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11.5px] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Campus food intelligence
          </span>
          <h1 className="mt-6 max-w-[18ch] font-display text-[clamp(2.3rem,4.6vw,3.4rem)] leading-[0.98] font-semibold tracking-[-0.04em] text-white">
            Your campus.<br />Your food.<br /><span className="text-accent">Smarter.</span>
          </h1>
          <p className="mt-4 max-w-[34ch] text-[13.5px] leading-[1.6] text-[#c9c9c9]">
            Vote on the mess, see demand before the queue, order into a Smart Meal Window, and collect with a single-use CampusDrop pass.
          </p>
        </div>
        <div className="relative z-[1] mt-8 grid grid-cols-3 gap-2.5">
          {HIGHLIGHTS.map((x) => (
            <div key={x.title} className="rounded-2xl border border-white/12 bg-white/6 px-3 py-3">
              <Icon name={x.icon} size={20} className="text-accent" />
              <p className="mt-2 text-[11.5px] leading-[1.3] font-semibold text-white">{x.title}</p>
              <p className="mt-0.5 text-[10.5px] text-[#b3b3b3]">{x.note}</p>
            </div>
          ))}
        </div>
        <p className="relative z-[1] mt-6 text-[10.5px] leading-[1.5] text-[#a3a3a3]">
          Concept demo · {CAMPUS_NAME} · simulated campus, payments and Swiggy MCP calls. Not affiliated with Swiggy.
        </p>
      </section>

      <section className="card flex flex-col p-6 max-sm:p-4" aria-labelledby="onb-title">
        <ol className="mb-5 grid grid-cols-3 gap-2" aria-label="Onboarding progress">
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? 'step' : undefined}>
              <span className={`block h-1.5 rounded-full transition-colors ${i <= step ? 'bg-accent' : 'bg-surface-2'}`} />
              <span className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold ${i === step ? 'text-ink' : i < step ? 'text-accent-ink' : 'text-ink-faint'}`}>
                {i < step ? <Icon name="check" size={12} /> : <span className="tabular-nums">{i + 1}</span>}
                {label}
              </span>
            </li>
          ))}
        </ol>

        <div className="mb-4">
          <p className="overline">Step {step + 1} of {STEPS.length}</p>
          <h2 id="onb-title" className="mt-0.5 text-[1.55rem]">{title}</h2>
        </div>

        {step === 0 ? (
          <form
            className="flex flex-1 flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (otpSent) verify();
              else sendOtp();
            }}
          >
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-[linear-gradient(120deg,var(--color-accent-wash),#fff_70%)] p-3">
              <FoodArt name="Campus thali" size="sm" />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold">Demo sign-in, real flow</p>
                <p className="text-[12px] leading-[1.45] text-ink-soft">Supabase Auth is the production path. This demo sends no SMS and keeps you on-device.</p>
              </div>
            </div>
            <div>
              <label className={LABEL} htmlFor="phone">Mobile number</label>
              <div className="flex gap-2">
                <span className="grid place-items-center rounded-xl border border-line bg-surface-2 px-3 text-[13px] font-semibold">+91</span>
                <input
                  id="phone"
                  className={FIELD}
                  value={phone.replace('+91 ', '')}
                  onChange={(e) => setPhone(`+91 ${e.target.value.replace(/[^\d\s]/g, '').slice(0, 12)}`)}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="98765 43210"
                />
              </div>
            </div>
            {otpSent ? (
              <div>
                <label className={LABEL} htmlFor="otp">One-time code</label>
                <input
                  id="otp"
                  className={`${FIELD} tracking-[0.3em] tabular-nums`}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-describedby="otp-help"
                />
                <p id="otp-help" className="mt-1.5 text-[12px] leading-[1.45] text-ink-soft">
                  Demo OTP is <b className="font-mono text-ink">123456</b>. No SMS leaves your device.
                </p>
              </div>
            ) : null}
            {otpError ? <p className="form-error" role="alert">{otpError}</p> : null}
            <button type="submit" className="btn btn-primary btn-block">
              {otpSent ? 'Verify & continue' : 'Send demo OTP'}
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => finish()}>
              Use demo profile · skip sign-in
            </button>
            <p className="fine mt-auto text-center">By continuing you agree this is a simulated product demo, not a real food service.</p>
          </form>
        ) : null}

        {step === 1 ? (
          <form
            className="flex flex-1 flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) setStep(2);
            }}
          >
            <div>
              <label className={LABEL} htmlFor="name">Your name</label>
              <input id="name" className={FIELD} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div>
              <label className={LABEL} htmlFor="year">Year & branch</label>
              <input id="year" className={FIELD} value={year} onChange={(e) => setYear(e.target.value)} />
            </div>
            <div>
              <span className={LABEL}>Hostel</span>
              <div className="grid grid-cols-2 gap-2 max-[430px]:grid-cols-1">
                {HOSTELS.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={h.id === hostelId}
                    className={`flex min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      h.id === hostelId ? 'border-ink bg-white shadow-[inset_0_0_0_1px_var(--color-ink)]' : 'border-line bg-surface hover:border-line-strong'
                    }`}
                    onClick={() => {
                      setHostelId(h.id);
                      setGateId(h.gateId);
                    }}
                  >
                    <span className="min-w-0">
                      <b className="block truncate text-[12.5px] font-semibold">{h.name}</b>
                      <span className="text-[11px] text-ink-faint">{h.residents} residents · {h.walkMin} min walk</span>
                    </span>
                    {h.id === hostelId ? <Icon name="check" size={15} className="text-accent" /> : null}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={LABEL} htmlFor="gate">Nearest CampusDrop gate</label>
              <select id="gate" className={FIELD} value={gateId} onChange={(e) => setGateId(e.target.value)}>
                {GATES.map((g) => <option key={g.id} value={g.id}>{g.name} — {g.landmark}</option>)}
              </select>
              <p className="mt-1 text-[11.5px] text-ink-faint">
                {hostel.name} is about a {hostel.walkMin}-minute walk from {gateId === hostel.gateId ? hostelGate.name : getGate(gateId).name}.
              </p>
            </div>
            <div className="mt-auto flex gap-2 pt-1">
              <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>Back</button>
              <button type="submit" className="btn btn-primary flex-1" disabled={!name.trim()}>
                Continue
              </button>
            </div>
          </form>
        ) : null}

        {step === 2 ? (
          <form
            className="flex flex-1 flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              finish();
            }}
          >
            <div>
              <span className={LABEL}>Dietary preference</span>
              <div className="grid grid-cols-2 gap-2 max-[430px]:grid-cols-1">
                {DIETS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={dietary === d.id}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition-colors ${
                      dietary === d.id ? 'border-accent bg-accent-wash' : 'border-line bg-surface hover:border-line-strong'
                    }`}
                    onClick={() => setDietary(d.id)}
                  >
                    <b className="block text-[12.5px] font-semibold">{d.label}</b>
                    <span className="mt-0.5 block text-[11px] leading-[1.35] text-ink-soft">{d.note}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className={LABEL}>Spice comfort</span>
              <div className="flex flex-wrap gap-2">
                {(['mild', 'medium', 'spicy'] as SpicePref[]).map((s) => (
                  <button key={s} type="button" className={`${CHOICE} ${spice === s ? CHOICE_ON : CHOICE_OFF}`} aria-pressed={spice === s} onClick={() => setSpice(s)}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface-2/60 p-3">
              <p className="text-[12.5px] font-semibold">Notifications</p>
              <p className="mt-0.5 text-[11.5px] leading-[1.45] text-ink-soft">Meal-window openings, order updates, vote reminders and CampusDrop handoffs. You can change all four later.</p>
            </div>
            <div className="mt-auto flex gap-2 pt-1">
              <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
              <button type="submit" className="btn btn-primary flex-1">
                Enter Tiffy
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </div>
  );
}
