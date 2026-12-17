import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../lib/store';
import { agentGreeting, askTiffy, type AgentConfirm, type AgentLink } from '../../lib/agent';
import { buildOrder, newClientKey, newTxnId, orderWindow } from '../../lib/logic';
import { inr } from '../../lib/time';
import type { ToolTrace } from '../../lib/mcpTools';
import { Pill } from '../../components/ui';

interface ChatMsg {
  id: number;
  role: 'user' | 'agent';
  text: string;
  tools?: ToolTrace[];
  links?: AgentLink[];
  confirm?: AgentConfirm;
  confirmed?: boolean;
}

const SUGGESTIONS = [
  'What’s for lunch?',
  'Will the mess be crowded?',
  'Recommend something under ₹120',
  'Find chips on Instamart',
  'Where do I pick up?',
  'Track my last order',
];

export function Assistant() {
  const { state, dispatch, toast } = useStore();
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: 1, role: 'agent', text: agentGreeting(state) },
  ]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(2);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, pending]);

  function send(raw = input) {
    const text = raw.trim();
    if (!text || pending) return;
    setInput('');
    const userMsg: ChatMsg = { id: nextId.current++, role: 'user', text };
    setMessages((m) => [...m, userMsg]);
    setPending(true);
    window.setTimeout(() => {
      const reply = askTiffy(state, text);
      setMessages((m) => [
        ...m,
        { id: nextId.current++, role: 'agent', text: reply.text, tools: reply.tools, links: reply.links, confirm: reply.confirm },
      ]);
      setPending(false);
    }, 420);
  }

  function confirmOrder(msgId: number, confirm: AgentConfirm) {
    const win = orderWindow(state);
    const pickup = state.pickupPoints.find((p) => p.open && p.gateId === state.profile.gateId) ?? state.pickupPoints.find((p) => p.open);
    if (!pickup) {
      toast('No CampusDrop point is open, so the simulated order was not placed.', 'error');
      return;
    }
    const order = buildOrder(state, {
      window: win,
      restaurantId: confirm.restaurantId,
      gateId: state.profile.gateId,
      hostelId: state.profile.hostelId,
      items: confirm.items,
      channel: 'swiggy_food',
      pickupPointId: pickup.id,
      payment: { method: 'UPI · simulated', status: 'paid', txnId: newTxnId(), simulated: true },
      windowLabel: `${win.meal[0].toUpperCase()}${win.meal.slice(1)} · Swiggy (simulated)`,
      clientKey: newClientKey(),
    });
    dispatch({ type: 'place_order', order });
    setMessages((m) => m.map((x) => (x.id === msgId ? { ...x, confirmed: true } : x)));
    toast(`${order.id} confirmed after your explicit confirmation. ${inr(order.paidTotal ?? order.total)} simulated.`);
    window.location.hash = `/student/pass/${order.id}`;
  }

  return (
    <div className="page mx-auto max-w-[980px]">
      <div className="page-head">
        <div>
          <p className="eyebrow">TIFFY AI · Campus Agent</p>
          <h1>Ask the campus.</h1>
          <p className="page-sub">Mess menus, demand, windows, pickup and Instamart — answered through the custom TIFFY MCP tools.</p>
        </div>
        <Pill tone="accent">Local agent · simulated</Pill>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(230px,0.34fr)] items-start gap-4 max-[860px]:grid-cols-1">
        <section className="card flex min-h-[560px] flex-col overflow-hidden p-0" aria-label="Tiffy AI chat">
          <header className="flex items-center justify-between gap-3 border-b border-line bg-[linear-gradient(120deg,#202020,#2d2d2d)] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent font-display text-[17px] font-semibold text-white">T</span>
              <div>
                <b className="block text-[13px] font-semibold">Tiffy Campus Agent</b>
                <span className="text-[10.5px] text-[#bdbdbd]">Local tool router · mock commerce · OpenAI Agents SDK adapter on the server</span>
              </div>
            </div>
            <span className="flex-none rounded-full border border-white/20 px-2 py-0.5 text-[10px] font-semibold">simulated</span>
          </header>

          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 max-h-[min(62vh,620px)] max-sm:p-3">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.55] ${
                  m.role === 'user' ? 'rounded-br-md bg-ink text-white' : 'rounded-bl-md border border-line bg-surface text-ink'
                }`}>
                  <p className="whitespace-pre-line">{m.text}</p>
                  {m.tools?.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2">
                      {m.tools.map((t, i) => (
                        <details key={`${t.tool}-${i}`} className="rounded-lg border border-line bg-surface-2/70 px-2 py-1 text-[10.5px] text-ink-soft">
                          <summary className="cursor-pointer font-semibold text-ink">{t.tool}</summary>
                          <p className="mt-1 max-w-[42ch] leading-[1.4]">{t.summary}</p>
                          <code className="mt-1 block text-[10px] text-ink-faint">{JSON.stringify(t.args)}</code>
                        </details>
                      ))}
                    </div>
                  ) : null}
                  {m.links?.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.links.map((l) => (
                        <a key={`${l.href}-${l.label}`} className="rounded-full border border-line-strong bg-white px-2.5 py-1 text-[11px] font-semibold text-ink no-underline hover:border-ink" href={l.href}>{l.label}</a>
                      ))}
                    </div>
                  ) : null}
                  {m.confirm ? (
                    m.confirmed ? (
                      <p className="mt-2 rounded-lg border border-[#bbe5c8] bg-ok-wash px-2.5 py-1.5 text-[11.5px] font-semibold text-ok">Confirmed once. Opening the CampusDrop pass…</p>
                    ) : (
                      <div className="mt-2 rounded-xl border border-[#f3c59a] bg-accent-wash p-2.5">
                        <p className="text-[11.5px] leading-[1.45] font-medium text-ink">This will create a <b>simulated Swiggy Food order</b> and a simulated payment. Nothing is charged and no real order is sent.</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => confirmOrder(m.id, m.confirm!)}>{m.confirm.label} · confirm</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMessages((ms) => ms.map((x) => (x.id === m.id ? { ...x, confirm: undefined } : x)))}>Cancel</button>
                        </div>
                      </div>
                    )
                  ) : null}
                </div>
              </div>
            ))}
            {pending ? (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-line bg-surface px-3 py-2.5" aria-label="Tiffy is thinking">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:240ms]" />
                </div>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          <div className="border-t border-line p-3 max-sm:p-2.5">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="cursor-pointer rounded-full border border-line-strong bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <input
                className="min-w-0 flex-1 rounded-full border border-line-strong bg-white px-3.5 py-2.5 text-[13px] text-ink placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about lunch, demand, a dish or pickup…"
                aria-label="Message Tiffy AI"
              />
              <button type="submit" className="btn btn-primary" disabled={!input.trim() || pending} aria-label="Send message">Send</button>
            </form>
            <p className="mt-2 text-[10.5px] leading-[1.4] text-ink-faint">Purchases always need your explicit confirmation. The agent never sees payment credentials; the server holds MCP tokens in production.</p>
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-3 max-[860px]:grid max-[860px]:grid-cols-2 max-[620px]:grid-cols-1">
          <section className="card">
            <p className="overline">Custom MCP tools</p>
            <ul className="mt-1.5 flex flex-col gap-1 text-[11.5px] text-ink-soft">
              {['get_campus_info', 'get_hostel_info', 'get_mess_menu', 'analyse_mess_feedback', 'get_meal_votes', 'predict_food_demand', 'recommend_meal_window', 'get_campus_pickup_points', 'get_restaurant_capacity', 'get_order_analytics'].map((t) => (
                <li key={t} className="font-mono text-[10.5px] leading-[1.5]">{t}</li>
              ))}
            </ul>
          </section>
          <section className="card">
            <p className="overline">Commerce sessions</p>
            <div className="mt-1.5 flex flex-col gap-1.5 text-[11.5px] leading-[1.45] text-ink-soft">
              <p><b className="text-ink">Swiggy Food</b><br />session food-demo-01 · cart separate</p>
              <p><b className="text-ink">Instamart</b><br />session instamart-demo-01 · cart separate</p>
            </div>
            <p className="fine mt-2">OAuth tokens and payment verification belong on the Node server, never in the mobile app.</p>
          </section>
          <section className="card">
            <p className="overline">What is real</p>
            <p className="mt-1 text-[12px] leading-[1.5] text-ink-soft">The demand model, votes, menus, passes and dashboards are fully functional local logic. Swiggy and Instamart are clearly labelled mocks.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
