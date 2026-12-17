import type { AppState, MealId } from './types';
import { DEMO_DATE_KEY, inr } from './time';
import { getHostel, MEAL_LABEL } from './seed';
import { forecastFor } from './forecast';
import { orderWindow, resolveWindowStatus, voteTally } from './logic';
import {
  analyseMessFeedback, getCampusInfo, getCampusPickupPoints, getHostelInfo, getMealVotes,
  getMessMenu, getOrderAnalytics, getRestaurantCapacity, predictFoodDemand, recommendMealWindow,
  type ToolTrace,
} from './mcpTools';
import { INSTAMART_PRODUCTS } from './instamart';

export interface AgentConfirm {
  label: string;
  restaurantId: string;
  items: Array<{ dishId: string; qty: number }>;
  total: number;
}

export interface AgentLink {
  label: string;
  href: string;
}

export interface AgentReply {
  text: string;
  tools: ToolTrace[];
  links: AgentLink[];
  confirm?: AgentConfirm;
}

function mealFromText(text: string): MealId {
  if (/breakfast/i.test(text)) return 'breakfast';
  if (/snack|evening/i.test(text)) return 'snacks';
  if (/dinner|night/i.test(text)) return 'dinner';
  return 'lunch';
}

function firstSentence(text: string): string {
  return text.split(/(?<=[.!?])\s/)[0] ?? text;
}

export function askTiffy(state: AppState, raw: string): AgentReply {
  const text = raw.trim();
  const q = text.toLowerCase();
  const meal = mealFromText(q);
  const tools: ToolTrace[] = [];

  if (!text) {
    return { text: 'Ask me about today’s mess menu, demand, a meal window, your pass, or snacks on Instamart.', tools: [], links: [] };
  }

  // Instamart: a separate MCP session and a separate cart.
  if (/instamart|chips|snack|noodle|grocer|milk|bread|essential|chocolate|cold drink|munchie/.test(q)) {
    const words = q.split(/\s+/).filter((w) => w.length > 3);
    const matches = INSTAMART_PRODUCTS.filter((p) => {
      const hay = `${p.name} ${p.category} ${p.tags.join(' ')}`.toLowerCase();
      return words.some((w) => hay.includes(w)) || /snack|munchie/.test(q) && p.category === 'Munchies';
    });
    const picks = (matches.length ? matches : INSTAMART_PRODUCTS.filter((p) => p.tags.includes('Bestseller'))).slice(0, 4);
    tools.push({
      tool: 'instamart_mcp',
      args: { query: text, session: 'instamart' },
      summary: `${picks.length} products from the simulated Instamart session`,
    });
    const lines = picks.map((p) => `• ${p.name} — ${inr(p.price)} (${p.unit})`).join('\n');
    return {
      text: `Instamart has these in the mock catalogue:\n${lines}\n\nThis uses a separate Instamart cart from food orders. Nothing is purchased until you review the cart and confirm the simulated payment.`,
      tools,
      links: [{ label: 'Open Instamart', href: '#/student/instamart' }],
    };
  }

  // Active order status.
  if (/status|track|my order|where is|latest order|pass/.test(q)) {
    const analytics = getOrderAnalytics(state);
    tools.push({ tool: 'get_order_analytics', args: {}, summary: `latest order ${analytics.myLatestOrder?.id ?? 'none'}` });
    const mine = analytics.myLatestOrder;
    if (!mine) {
      return {
        text: 'You have no order in this demo yet. The lunch window is a good place to start — or ask me to recommend something under ₹120.',
        tools,
        links: [{ label: 'Browse food', href: '#/student/discover' }, { label: 'Today’s windows', href: '#/student' }],
      };
    }
    const meta: Record<string, string> = {
      confirmed: 'the kitchen is preparing it',
      ready: 'it is packed and waiting for the CampusDrop wave',
      in_wave: 'it is out for handoff at your gate',
      completed: 'it was collected and the pickup code is now spent',
      cancelled: 'it was cancelled and refunded in the demo',
    };
    return {
      text: `${mine.id} is ${mine.status.replace('_', ' ')} — ${meta[mine.status] ?? mine.status}. It was placed at ${mine.placedAt} for ${inr(mine.total)} (${mine.channel === 'instamart' ? 'Instamart mock' : mine.channel === 'swiggy_food' ? 'Swiggy Food mock' : 'meal window'}).`,
      tools,
      links: [{ label: `Open pass ${mine.id}`, href: `#/student/pass/${mine.id}` }, { label: 'All orders', href: '#/student/orders' }],
    };
  }

  // Pickup points.
  if (/pickup|pick up|collect|which gate|where do i|drop point|campusdrop/.test(q)) {
    const points = getCampusPickupPoints(state);
    const hostel = getHostelInfo(state);
    tools.push({ tool: 'get_campus_pickup_points', args: { gate: hostel.gate }, summary: `${points.points.filter((p) => p.open).length} open points` });
    const open = points.points.filter((p) => p.open);
    return {
      text: `Open CampusDrop points right now:\n${open.map((p) => `• ${p.name} — ${p.landmark} (${p.capacity} slots)`).join('\n')}\n\nYour hostel, ${hostel.name}, walks to ${hostel.gate} in about ${hostel.walkMin} minutes. Instamart pickups can use the Library porch lockers.`,
      tools,
      links: [{ label: 'Your pass', href: '#/student/orders' }, { label: 'Pickup settings', href: '#/student/profile' }],
    };
  }

  // A direct "order X" ask still needs an explicit confirmation card.
  const dishCandidates = state.restaurants
    .filter((r) => (r.kind ?? 'food') === 'food')
    .flatMap((r) => r.dishes.filter((d) => d.available).map((d) => ({ restaurant: r, dish: d })));
  // Match the full dish name first, then a distinctive word from it ("dosa", "roll", "jamun").
  const dishWords = (name: string) => name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4);
  const named =
    dishCandidates.find(({ dish }) => q.includes(dish.name.toLowerCase())) ??
    dishCandidates.find(({ dish }) => dishWords(dish.name).some((w) => q.includes(w)));

  // Recommendations and food discovery.
  if (named || /recommend|suggest|hungry|what should i eat|something|under|below|order/.test(q)) {
    const budgetMatch = q.match(/(?:under|below|within|₹)\s*₹?\s*(\d{2,3})/);
    const budget = budgetMatch ? Number(budgetMatch[1]) : 140;
    const diet = state.profile.dietary;
    const dietOk = (veg: boolean) => diet === 'nonveg' || veg;
    const picks = named
      ? [named]
      : dishCandidates
          .filter(({ dish }) => dietOk(dish.veg) && dish.price <= budget)
          .sort((a, b) => b.restaurant.rating - a.restaurant.rating || b.dish.mix - a.dish.mix)
          .slice(0, 3);
    const window = recommendMealWindow(state);
    const capacity = getRestaurantCapacity(state);
    tools.push({ tool: 'recommend_meal_window', args: { meal: window.meal }, summary: `${window.label} ${window.status}, ${window.slotsTaken}/${window.capacity} slots` });
    tools.push({ tool: 'get_restaurant_capacity', args: {}, summary: `${capacity.restaurants.filter((r) => r.acceptingOrders).length} kitchens accepting` });
    if (!picks.length) {
      return {
        text: `Nothing under ${inr(budget)} matches your ${diet} preference right now. Try a higher budget or check the mess menu — lunch risk is ${Math.round(forecastFor(state, DEMO_DATE_KEY, 'lunch', state.profile.hostelId).risk * 100)}% today.`,
        tools,
        links: [{ label: 'Mess Pulse', href: '#/student/mess' }],
      };
    }
    const lines = picks
      .map(({ restaurant, dish }) => `• ${dish.name} at ${restaurant.name} — ${inr(dish.price)}${dish.veg ? ' · veg' : ''}`)
      .join('\n');
    const top = picks[0];
    return {
      text: `Good picks for you${named ? '' : ` under ${inr(budget)}`}:\n${lines}\n\nThe ${window.label.toLowerCase()} is ${window.status} (${window.slotsTaken}/${window.capacity} slots). I can hold ${top.dish.name} in a simulated Swiggy Food order, but you must confirm the payment step first.`,
      tools,
      links: picks.map(({ restaurant, dish }) => ({ label: `${dish.name} · ${restaurant.name}`, href: `#/student/discover/${restaurant.id}` })),
      confirm: {
        label: `Order ${top.dish.name} · ${inr(top.dish.price)}`,
        restaurantId: top.restaurant.id,
        items: [{ dishId: top.dish.id, qty: 1 }],
        total: top.dish.price,
      },
    };
  }

  // Votes and mess feedback.
  if (/feedback|complaint|taste|quality|review|vote|skip|eat|unsure/.test(q)) {
    const votes = getMealVotes(state, DEMO_DATE_KEY, meal, state.profile.hostelId);
    const feedback = analyseMessFeedback(state, meal, state.profile.hostelId);
    tools.push({ tool: 'get_meal_votes', args: { meal, hostel: feedback.hostel }, summary: `${votes.total} votes, ${Math.round(votes.skipShare * 100)}% skip` });
    tools.push({ tool: 'analyse_mess_feedback', args: { meal }, summary: `${feedback.entries} feedback entries, taste ${feedback.avgTaste}` });
    const complaint = feedback.complaints[0];
    return {
      text: `${feedback.meal === 'lunch' ? 'Lunch' : MEAL_LABEL[feedback.meal]} at ${feedback.hostel}: ${votes.total} votes, ${Math.round(votes.skipShare * 100)}% say skip and ${Math.round(votes.eatShare * 100)}% say eat. Recent taste score is ${feedback.avgTaste} across ${feedback.entries} feedback entries.${complaint ? ` A recurring complaint: “${firstSentence(complaint)}”` : ''}\n\nYour vote is ${votes.myVote ?? 'not cast yet'} — one vote per meal, changeable until the window closes.`,
      tools,
      links: [{ label: 'Vote in Mess Pulse', href: '#/student/mess' }],
    };
  }

  // Kitchen capacity.
  if (/capacity|busy|kitchen|restaurant|restaurants|open now|accepting/.test(q)) {
    const cap = getRestaurantCapacity(state);
    tools.push({ tool: 'get_restaurant_capacity', args: {}, summary: `${cap.restaurants.length} kitchens` });
    const lines = cap.restaurants
      .map((r) => `• ${r.name} — ${r.acceptingOrders ? `${r.capacity} covers open` : 'paused'}, ${r.availableItems} items, rated ${r.rating}/5`)
      .join('\n');
    return {
      text: `Kitchen status from the campus model:\n${lines}\n\nCapacity is pooled into the meal windows; a paused kitchen contributes zero expected orders.`,
      tools,
      links: [{ label: 'Discover restaurants', href: '#/student/discover' }],
    };
  }

  // Campus and hostel facts.
  if (/campus|college|hostel|gate|where am i|residents/.test(q)) {
    const campus = getCampusInfo(state);
    const hostel = getHostelInfo(state);
    tools.push({ tool: 'get_campus_info', args: {}, summary: campus.campus });
    tools.push({ tool: 'get_hostel_info', args: { hostel: hostel.id }, summary: hostel.name });
    return {
      text: `${campus.campus} has ${campus.residents.toLocaleString('en-IN')} hostel residents across ${campus.hostels.length} hostels. You are in ${hostel.name} (${hostel.residents} residents), ${hostel.walkMin} minutes from ${hostel.gate}. Open pickup points near you: ${hostel.openPickupPoints.join(', ') || 'none right now'}.`,
      tools,
      links: [{ label: 'Campus & preferences', href: '#/student/profile' }],
    };
  }

  // Default: the mess and window picture for today.
  const menu = getMessMenu(state, DEMO_DATE_KEY, meal);
  const votes = getMealVotes(state, DEMO_DATE_KEY, meal, state.profile.hostelId);
  const demand = predictFoodDemand(state, DEMO_DATE_KEY, meal, state.profile.hostelId);
  const window = recommendMealWindow(state, meal);
  tools.push({ tool: 'get_mess_menu', args: { meal }, summary: `${menu.dishes.length} dishes` });
  tools.push({ tool: 'get_meal_votes', args: { meal }, summary: `${votes.total} votes` });
  tools.push({ tool: 'predict_food_demand', args: { meal }, summary: `${Math.round(demand.skipRisk * 100)}% skip risk` });
  tools.push({ tool: 'recommend_meal_window', args: { meal }, summary: `${window.status} window` });
  const drivers = demand.drivers.slice(0, 2).map((d) => `${d.label} (+${d.pts} pts)`).join('; ');
  return {
    text: `${MEAL_LABEL[meal]} at the mess: ${menu.dishes.join(', ') || 'menu not posted'}.\n\nI predict ${Math.round(demand.skipRisk * 100)}% skip risk at ${demand.hostel} (${demand.expectedSkips} of ${getHostel(state.profile.hostelId).residents} residents), so roughly ${demand.alternativeOrders} alternative orders. ${votes.total ? `${Math.round(votes.skipShare * 100)}% of ${votes.total} votes say skip.` : 'No votes yet.'}\n\nThe ${window.label.toLowerCase()} is ${window.status}, ${window.opensAt}–${window.closesAt}, ${window.slotsTaken}/${window.capacity} slots taken.${drivers ? ` Why: ${drivers}.` : ''}`,
    tools,
    links: [{ label: 'Open Mess Pulse', href: '#/student/mess' }, { label: 'See the window', href: `#/student/window/${window.windowId}` }],
  };
}

export function agentGreeting(state: AppState): string {
  const hostel = getHostel(state.profile.hostelId);
  const win = orderWindow(state);
  const status = resolveWindowStatus(state, win);
  const tally = voteTally(state, DEMO_DATE_KEY, win.meal, hostel.id);
  return `Hi ${state.profile.name.split(' ')[0]} — I’m Tiffy, your campus food agent. Lunch skip risk is ${Math.round(forecastFor(state, DEMO_DATE_KEY, 'lunch', hostel.id).risk * 100)}% at ${hostel.name}, and the lunch window is ${status}. ${tally.total ? `${Math.round(tally.skipShare * 100)}% of ${tally.total} votes say skip.` : ''} Ask me anything about the mess, demand, food or pickup.`;
}
