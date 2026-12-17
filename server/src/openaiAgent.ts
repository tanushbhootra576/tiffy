import { Agent, MCPServerStreamableHttp, run, setTracingDisabled, tool } from '@openai/agents';
import * as z from 'zod';
import type { AgentAnswer, AgentProposal, AgentTrace, TiffyAgent } from './agent.js';

/**
 * OpenAI Agents SDK bridge (optional).
 *
 * Only used when OPENAI_API_KEY is set on the server. The agent talks to the
 * custom TIFFY Campus MCP server over Streamable HTTP (the same 10 tools that
 * are served at /mcp and over stdio), and can only *propose* an order through
 * the `propose_order` tool. Proposing never purchases anything: the proposal
 * comes back to the browser as a confirmation card and is executed by the
 * deterministic `TiffyAgent.confirm(id, { confirm: true })` path only after
 * the student explicitly confirms. All commerce stays in the mock adapters.
 */
export function openAiSdkEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

export async function askWithOpenAiAgentsSdk(args: {
  message: string;
  studentName: string;
  hostelId: string;
  mcpUrl: string;
  fallback: TiffyAgent;
}): Promise<AgentAnswer> {
  if (process.env.OPENAI_TRACING !== 'true') setTracingDisabled(true);

  const campusMcp = new MCPServerStreamableHttp({
    url: `${args.mcpUrl.replace(/\/$/, '')}/mcp`,
    name: 'tiffy-campus',
    useStructuredContent: true,
    cacheToolsList: false,
  });

  let proposal: AgentProposal | null = null;

  const proposeOrder = tool({
    name: 'propose_order',
    description:
      'Prepare a simulated order proposal for the student. This does NOT place or pay for an order. ' +
      'Use it only after the student asks to order or asks for a recommendation they might order. ' +
      'The student must confirm in the UI before anything is placed; the result includes a confirmationId.',
    parameters: z.object({
      channel: z.enum(['swiggy_food', 'instamart']).describe('swiggy_food for restaurant meals, instamart for groceries/snacks (separate cart).'),
      item_id: z.string().describe('Catalogue item id, e.g. d101 for food or i101 for Instamart.'),
      quantity: z.number().int().min(1).max(10).default(1),
    }),
    execute: async ({ channel, item_id, quantity }) => {
      const result = args.fallback.proposeByIds(channel, [{ itemId: item_id, qty: quantity }], {
        studentName: args.studentName,
        hostelId: args.hostelId,
      });
      if ('error' in result) return { ok: false, error: result.error };
      proposal = result;
      return {
        ok: true,
        confirmationId: result.id,
        channel: result.channel,
        summary: result.label,
        estimatedItemTotal: `₹${result.estimatedItemTotal}`,
        pickupPoint: result.pickupPointName,
        note: 'Simulated proposal only — no payment or order until the student confirms.',
      };
    },
  });

  const agent = new Agent({
    name: 'Tiffy Campus Agent',
    model: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
    instructions: [
      'You are Tiffy, a campus food assistant for Garden City Institute of Technology.',
      `The student is ${args.studentName} (hostel id ${args.hostelId}).`,
      'Use the tiffy-campus MCP tools for every campus fact: mess menus, votes, feedback, demand predictions, meal windows, pickup points, kitchen capacity and order analytics.',
      'All campus data, commerce, payments and Swiggy / Instamart integrations in this environment are simulated. Never claim a real Swiggy order was placed or that real money moved.',
      'For any purchase request or recommendation the student might order, call propose_order first. Never say an order has been placed: tell the student to press the confirm button on the card to place the simulated order, or to cancel.',
      'Instamart uses a separate cart/session from Swiggy Food; keep them distinct.',
      'Be concise: short paragraphs or bullets with rupee prices. Mention the meal window hours and pickup point when recommending food.',
    ].join(' '),
    mcpServers: [campusMcp],
    tools: [proposeOrder],
  });

  await campusMcp.connect();
  try {
    const result = await run(agent, args.message, { maxTurns: 8 });
    const tools: AgentTrace[] = [];
    for (const item of result.newItems) {
      if (item.type !== 'tool_call_item') continue;
      const raw = item.rawItem as { name?: string; arguments?: string; type?: string };
      if (!raw.name) continue;
      let parsedArgs: Record<string, string | number | boolean> = {};
      try {
        const parsed = raw.arguments ? (JSON.parse(raw.arguments) as Record<string, unknown>) : {};
        parsedArgs = Object.fromEntries(
          Object.entries(parsed).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)),
        ) as Record<string, string | number | boolean>;
      } catch {
        parsedArgs = {};
      }
      tools.push({
        tool: raw.name,
        args: parsedArgs,
        summary: raw.name === 'propose_order' ? 'order proposal (awaiting explicit confirmation)' : 'via TIFFY Campus MCP',
        simulated: true,
      });
    }
    const reply = typeof result.finalOutput === 'string' && result.finalOutput.trim()
      ? result.finalOutput.trim()
      : 'I could not compose an answer. Try asking about the mess menu, demand, a meal window or your order.';
    return {
      reply,
      tools,
      links: [],
      confirm: proposal,
      simulated: true,
    };
  } finally {
    await campusMcp.close();
  }
}
