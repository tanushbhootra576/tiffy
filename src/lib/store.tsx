import {
  createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState,
  type ReactNode,
} from 'react';
import type {
  AppState, Aspect, CampusNotification, CartLine, FeedbackEntry, MealId, Order, OrderChannel,
  Restaurant, StudentProfile, VoteChoice, Wave,
} from './types';
import { nextWaveId } from './logic';
import { CAMPUS_STUDENTS, createInitialState, DEFAULT_PROFILE, PICKUP_POINTS } from './seed';

const STORAGE_KEY = 'tiffy:v2';

export type Action =
  | { type: 'tick' }
  | { type: 'advance'; minutes: number }
  | { type: 'complete_onboarding'; profile: StudentProfile }
  | { type: 'set_prefs'; patch: Partial<StudentProfile> }
  | { type: 'cast_vote'; dateKey: string; meal: MealId; choice: VoteChoice | null }
  | { type: 'cart_add'; cart: 'food' | 'instamart'; restaurantId?: string; itemId: string; qty: number }
  | { type: 'cart_clear'; cart: 'food' | 'instamart' }
  | { type: 'mark_notifications_read' }
  | { type: 'toggle_pickup_point'; id: string }
  | { type: 'set_pickup_capacity'; id: string; capacity: number }
  | { type: 'place_order'; order: Order }
  | { type: 'cancel_order'; orderId: string }
  | { type: 'mark_ready'; orderId: string }
  | { type: 'mark_all_ready'; restaurantId: string; windowId: string }
  | { type: 'toggle_dish'; restaurantId: string; dishId: string }
  | { type: 'set_capacity'; restaurantId: string; capacity: number; accepted: boolean }
  | { type: 'set_window_manual'; windowId: string; manual: 'open' | 'closed' | 'cancelled' | null }
  | { type: 'apply_window'; windowId: string; capacity: number }
  | { type: 'set_menu'; dateKey: string; meal: MealId; dishes: string[] }
  | { type: 'plan_wave'; windowId: string; gateId: string }
  | { type: 'dispatch_wave'; waveId: string }
  | { type: 'complete_order'; orderId: string; waveId: string }
  | { type: 'rate_order'; orderId: string; entry: FeedbackEntry }
  | { type: 'reset' };

function pushNotification(
  list: CampusNotification[],
  input: { title: string; body: string; kind: CampusNotification['kind']; ts: number },
): CampusNotification[] {
  const note: CampusNotification = {
    id: `ntf-live-${list.length + 1}-${Math.round(input.ts / 1000)}`,
    read: false,
    ...input,
  };
  return [note, ...list].slice(0, 24);
}

function addCartLine(lines: CartLine[], itemId: string, qty: number): CartLine[] {
  const next = lines
    .map((l) => (l.dishId === itemId ? { ...l, qty: l.qty + qty } : l))
    .filter((l) => l.qty > 0);
  if (!next.some((l) => l.dishId === itemId) && !lines.some((l) => l.dishId === itemId) && qty > 0) {
    next.push({ dishId: itemId, qty });
  }
  return next;
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'tick':
      return { ...state, simNow: state.simNow + 1000 };

    case 'advance':
      return { ...state, simNow: state.simNow + action.minutes * 60000 };

    case 'complete_onboarding':
      return {
        ...state,
        onboarded: true,
        profile: {
          ...action.profile,
          notifications: { ...DEFAULT_PROFILE.notifications, ...action.profile.notifications },
        },
        notifications: pushNotification(state.notifications, {
          title: `Welcome to Tiffy, ${action.profile.name.split(' ')[0]}`,
          body: `You are set up for ${action.profile.year}. Vote on today’s mess menu to sharpen the lunch forecast.`,
          kind: 'system',
          ts: state.simNow,
        }),
      };

    case 'set_prefs':
      return {
        ...state,
        profile: {
          ...state.profile,
          ...action.patch,
          notifications: {
            ...state.profile.notifications,
            ...(action.patch.notifications ?? {}),
          },
        },
      };

    case 'cast_vote': {
      const mine = state.votes.find(
        (v) => v.studentName === state.profile.name && v.dateKey === action.dateKey && v.meal === action.meal,
      );
      let votes: typeof state.votes;
      if (!action.choice) {
        votes = state.votes.filter((v) => v !== mine);
      } else if (mine) {
        votes = state.votes.map((v) => (v === mine ? { ...v, choice: action.choice!, ts: state.simNow } : v));
      } else {
        votes = [
          ...state.votes,
          {
            id: `vote-live-${state.votes.length + 1}-${Math.round(state.simNow / 1000)}`,
            dateKey: action.dateKey,
            meal: action.meal,
            hostelId: state.profile.hostelId,
            studentName: state.profile.name,
            choice: action.choice,
            ts: state.simNow,
          },
        ];
      }
      return { ...state, votes };
    }

    case 'cart_add': {
      if (action.cart === 'instamart') {
        return { ...state, instamartCart: addCartLine(state.instamartCart, action.itemId, action.qty) };
      }
      const rid = action.restaurantId ?? state.foodCart.restaurantId;
      if (!rid) return state;
      // One kitchen per food order, like a real food-delivery cart.
      const switching = state.foodCart.restaurantId !== null && state.foodCart.restaurantId !== rid;
      const base = switching ? [] : state.foodCart.items;
      const items = addCartLine(base, action.itemId, action.qty);
      return { ...state, foodCart: { restaurantId: items.length ? rid : null, items } };
    }

    case 'cart_clear':
      return action.cart === 'instamart'
        ? { ...state, instamartCart: [] }
        : { ...state, foodCart: { restaurantId: null, items: [] } };

    case 'mark_notifications_read':
      return { ...state, notifications: state.notifications.map((n) => ({ ...n, read: true })) };

    case 'toggle_pickup_point':
      return {
        ...state,
        pickupPoints: state.pickupPoints.map((p) => (p.id === action.id ? { ...p, open: !p.open } : p)),
      };

    case 'set_pickup_capacity':
      return {
        ...state,
        pickupPoints: state.pickupPoints.map((p) =>
          p.id === action.id ? { ...p, capacity: Math.max(0, Math.round(action.capacity)) } : p,
        ),
      };

    case 'place_order': {
      // Idempotency: the same client key or order id can never be stored twice.
      if (state.orders.some((o) => o.id === action.order.id)) return state;
      if (action.order.clientKey && state.orders.some((o) => o.clientKey === action.order.clientKey)) return state;
      const channelLabel: Record<OrderChannel, string> = {
        window: 'Smart Meal Window',
        swiggy_food: 'Swiggy Food (simulated)',
        instamart: 'Instamart (simulated)',
      };
      const channel = action.order.channel ?? 'window';
      const notifications = state.profile.notifications.orders
        ? pushNotification(state.notifications, {
            title: `Order ${action.order.id} confirmed`,
            body: `${action.order.items.map((i) => `${i.qty} × ${i.name}`).join(', ')} · ${channelLabel[channel]}. Show your pass at ${action.order.windowLabel.includes('CampusDrop') ? 'the pickup point' : 'your gate'}.`,
            kind: 'order',
            ts: state.simNow,
          })
        : state.notifications;
      return { ...state, orders: [...state.orders, action.order], notifications };
    }

    case 'cancel_order': {
      const target = state.orders.find((o) => o.id === action.orderId);
      if (!target || target.status !== 'confirmed') return state;
      const orders = state.orders.map((o) =>
        o.id === action.orderId ? { ...o, status: 'cancelled' as const } : o,
      );
      // A cancelled order must leave its draft wave so the wave can still be dispatched.
      const waves = state.waves
        .map((wv) =>
          wv.status === 'draft' && wv.orderIds.includes(action.orderId)
            ? { ...wv, orderIds: wv.orderIds.filter((id) => id !== action.orderId) }
            : wv,
        )
        .filter((wv) => wv.orderIds.length > 0 || wv.status !== 'draft');
      return { ...state, orders, waves };
    }

    case 'mark_ready':
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.id === action.orderId && o.status === 'confirmed' ? { ...o, status: 'ready' as const } : o,
        ),
      };

    case 'mark_all_ready':
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.windowId === action.windowId && o.restaurantId === action.restaurantId && o.status === 'confirmed'
            ? { ...o, status: 'ready' as const }
            : o,
        ),
      };

    case 'toggle_dish':
      return {
        ...state,
        restaurants: state.restaurants.map((r) =>
          r.id === action.restaurantId
            ? { ...r, dishes: r.dishes.map((d) => (d.id === action.dishId ? { ...d, available: !d.available } : d)) }
            : r,
        ),
      };

    case 'set_capacity':
      return {
        ...state,
        restaurants: state.restaurants.map((r) =>
          r.id === action.restaurantId
            ? { ...r, capacity: action.capacity, capacityAccepted: action.accepted }
            : r,
        ),
      };

    case 'set_window_manual':
      return {
        ...state,
        windows: state.windows.map((w) => (w.id === action.windowId ? { ...w, manual: action.manual } : w)),
      };

    case 'apply_window':
      return {
        ...state,
        windows: state.windows.map((w) => (w.id === action.windowId ? { ...w, capacity: action.capacity } : w)),
      };

    case 'plan_wave': {
      const eligible = state.orders.filter(
        (o) => o.windowId === action.windowId && o.gateId === action.gateId && o.status !== 'cancelled' && !o.waveId,
      );
      if (!eligible.length) return state;
      const ids = new Set(eligible.map((o) => o.id));
      // Late orders join an open draft wave for the same window and gate; once a wave is
      // dispatched or complete, the next batch of orders starts a fresh wave.
      const draft = state.waves.find(
        (wv) => wv.windowId === action.windowId && wv.gateId === action.gateId && wv.status === 'draft',
      );
      if (draft) {
        const wave: Wave = { ...draft, orderIds: [...draft.orderIds, ...eligible.map((o) => o.id)] };
        return {
          ...state,
          waves: state.waves.map((wv) => (wv.id === draft.id ? wave : wv)),
          orders: state.orders.map((o) => (ids.has(o.id) ? { ...o, waveId: wave.id } : o)),
        };
      }
      const wave: Wave = {
        id: nextWaveId(state),
        windowId: action.windowId,
        gateId: action.gateId,
        orderIds: eligible.map((o) => o.id),
        status: 'draft',
        createdAt: state.simNow,
      };
      return {
        ...state,
        waves: [...state.waves, wave],
        orders: state.orders.map((o) => (ids.has(o.id) ? { ...o, waveId: wave.id } : o)),
      };
    }

    case 'dispatch_wave': {
      const wave = state.waves.find((wv) => wv.id === action.waveId);
      if (!wave || wave.status !== 'draft') return state;
      const ids = new Set(wave.orderIds);
      const allReady = wave.orderIds.every((id) => state.orders.find((o) => o.id === id)?.status === 'ready');
      if (!allReady) return state;
      return {
        ...state,
        waves: state.waves.map((wv) =>
          wv.id === wave.id ? { ...wv, status: 'dispatched' as const, dispatchedAt: state.simNow } : wv,
        ),
        orders: state.orders.map((o) => (ids.has(o.id) && o.status === 'ready' ? { ...o, status: 'in_wave' as const } : o)),
      };
    }

    case 'complete_order': {
      const target = state.orders.find((o) => o.id === action.orderId);
      if (!target || target.status !== 'in_wave') return state;
      const orders = state.orders.map((o) =>
        o.id === action.orderId ? { ...o, status: 'completed' as const } : o,
      );
      const waves = state.waves.map((wv) => {
        if (wv.id !== action.waveId) return wv;
        const done = wv.orderIds.every((id) => orders.find((o) => o.id === id)?.status === 'completed');
        return done ? { ...wv, status: 'complete' as const, completedAt: state.simNow } : wv;
      });
      const notifications = state.profile.notifications.drop
        ? pushNotification(state.notifications, {
            title: `${target.id} collected at CampusDrop`,
            body: `Pickup verified once. The code is now spent and cannot be reused.`,
            kind: 'drop',
            ts: state.simNow,
          })
        : state.notifications;
      return { ...state, orders, waves, notifications };
    }

    case 'rate_order':
      return {
        ...state,
        feedback: [...state.feedback, action.entry],
        orders: state.orders.map((o) => (o.id === action.orderId ? { ...o, rated: true } : o)),
      };

    case 'set_menu': {
      const exists = state.messMenus.some((m) => m.dateKey === action.dateKey && m.meal === action.meal);
      const messMenus = exists
        ? state.messMenus.map((m) =>
            m.dateKey === action.dateKey && m.meal === action.meal ? { ...m, dishes: action.dishes } : m,
          )
        : [...state.messMenus, { dateKey: action.dateKey, meal: action.meal, dishes: action.dishes }];
      return { ...state, messMenus };
    }

    case 'reset':
      return createInitialState();

    default:
      return state;
  }
}

function loadState(): AppState {
  const base = createInitialState();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<AppState>;
    if (
      saved && typeof saved.simNow === 'number' && Array.isArray(saved.windows) && saved.windows.length === 4 &&
      Array.isArray(saved.restaurants) && saved.restaurants.length >= 3 && Array.isArray(saved.orders) &&
      saved.restaurants[0]?.dishes?.length
    ) {
      // Older saves may miss fields added later; fill them from a fresh seed.
      const savedRestaurants: Restaurant[] = saved.restaurants.map((r) => ({
        ...r,
        kind: r.kind ?? 'food',
        dishes: r.dishes.map((d) => ({ ...d })),
      }));
      const hasInstamart = savedRestaurants.some((r) => r.kind === 'instamart');
      if (!hasInstamart) savedRestaurants.push(...base.restaurants.filter((r) => r.kind === 'instamart'));
      const profileSeed = saved.profile ?? base.profile;
      return {
        ...base,
        ...saved,
        restaurants: savedRestaurants,
        profile: {
          ...base.profile,
          ...profileSeed,
          notifications: { ...base.profile.notifications, ...(profileSeed.notifications ?? {}) },
        },
        students: Array.isArray(saved.students) ? saved.students : CAMPUS_STUDENTS,
        votes: Array.isArray(saved.votes) ? saved.votes : base.votes,
        pickupPoints: Array.isArray(saved.pickupPoints) ? saved.pickupPoints : PICKUP_POINTS,
        notifications: Array.isArray(saved.notifications) ? saved.notifications : base.notifications,
        foodCart: saved.foodCart && Array.isArray(saved.foodCart.items) ? saved.foodCart : base.foodCart,
        instamartCart: Array.isArray(saved.instamartCart) ? saved.instamartCart : base.instamartCart,
        onboarded: typeof saved.onboarded === 'boolean' ? saved.onboarded : true,
      } as AppState;
    }
  } catch {
    // Corrupt or unavailable storage falls back to a fresh demo.
  }
  return base;
}

export interface Toast {
  id: number;
  message: string;
  tone: 'ok' | 'error' | 'info';
}

interface StoreValue {
  state: AppState;
  dispatch: (action: Action) => void;
  toast: (message: string, tone?: Toast['tone']) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const timers = useRef<number[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback((message: string, tone: Toast['tone'] = 'ok') => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 4200);
    timers.current.push(timer);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the demo still works in memory.
    }
  }, [state]);

  const value = useMemo<StoreValue>(
    () => ({ state, dispatch, toast, toasts, dismissToast }),
    [state, toast, toasts, dismissToast],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export type { Aspect };
