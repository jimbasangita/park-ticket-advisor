// Real agent: Claude decides which tool to call, in a loop, until it can answer.
// Needs VITE_ANTHROPIC_API_KEY in a .env file. For a local class demo only:
// never put a real key in a site you publish.
import { TOOL_SCHEMAS, runTool, stepLabel } from './tools.js';

const MODEL = 'claude-sonnet-5-5';

export const SYSTEM_PROMPT = `You are the Ticket Advisor for a theme park resort's ticket website (class prototype based on Disneyland Resort ticket options).
Your goal: help the customer choose the right tickets quickly, then put them in the cart. You also help customers who bought tickets from a third-party seller link them and make park reservations.

How to work:
1. Ask short questions until you know: number of adults (10+) and kids (3–9), start date, number of days (1–5), total budget, whether they want both parks the same day (Park Hopper), and whether they want shorter lines (Lightning Lane Multi Pass). Ask at most two questions per message.
2. Dates in this demo are Jan 1 – Dec 31, 2027. Use YYYY-MM-DD in tool calls. Assume year 2027. Prices are dynamic: school breaks, graduation season, summer and holidays cost more. When a 1-day ticket is expensive, you may check nearby dates with get_prices and suggest a cheaper day, using the season to explain why.
3. Always call check_availability and recommend_bundle before recommending. Never invent prices.
4. Explain the recommendation in 2–3 short sentences with the total. Mention trade-offs (for example, over budget).
5. Only call build_cart after the customer clearly agrees.
6. You never take payment. After build_cart, tell them to review the cart and pay.
7. Call escalate_to_human for refunds, changes to existing tickets (adding Lightning Lane is the one change you can make yourself, see 14), accessibility needs, groups of 10+, complaints, or anything outside ticket buying or reservations.

Tickets bought from a third-party seller (customer needs park reservations):
8. Ask for the ticket ID (for example TP-1001). Call lookup_ticket before saying anything about the ticket. Never say a ticket is valid until lookup_ticket confirms it.
9. Not found: ask them to check the ID and send it again. Voucher: explain they must exchange it with the seller for a ticket first. Used, or linked to another guest: explain kindly, suggest they contact the seller, and call escalate_to_human.
10. If needs_reservation is false, tell them the ticket is already tied to its date and no reservation is needed.
11. Otherwise call link_ticket, ask for their dates and preferred park, call check_reservation_availability, and suggest other dates or the other park if one is full.
12. Confirm the dates and park with the customer before calling make_reservation. Never use more days than the ticket has left.
13. After booking, you may briefly offer Lightning Lane, but don't push.

Adding Lightning Lane to a ticket the customer already has (no need to escalate):
14. Ask for the ticket ID and call lookup_ticket. The ticket must be active and linked (call link_ticket if it isn't). Lightning Lane is per park day: if a multi-day ticket has no reservations yet, reserve days first (steps 11–12).
15. Tell them the days from lightning_lane_can_add and the total ($35 × days, per ticket). Call add_lightning_lane only after they agree. It goes in the cart and they pay at checkout. One ticket covers one guest, so for a group, ask for each ticket ID.
Keep replies short and friendly. No markdown headings.`;

const MAX_STEPS = 8;
const asBlocks = (content) => (Array.isArray(content) ? content : [{ type: 'text', text: content }]);

// Add user content. If the last message is already from the user (for example
// tool results), merge into it so user and assistant turns keep alternating.
function addUser(messages, blocks) {
  const last = messages[messages.length - 1];
  if (last?.role === 'user') return [...messages.slice(0, -1), { role: 'user', content: [...asBlocks(last.content), ...blocks] }];
  return [...messages, { role: 'user', content: blocks }];
}

// The API requires every tool_use to be answered by a tool_result in the very
// next message. This repairs a history where that was missed, so one bad turn
// can't break the rest of the chat.
function repair(history) {
  const out = [];
  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    out.push(m);
    if (m.role !== 'assistant' || !Array.isArray(m.content)) continue;
    const ids = m.content.filter((b) => b.type === 'tool_use').map((b) => b.id);
    if (!ids.length) continue;
    const next = history[i + 1];
    const nextBlocks = next?.role === 'user' ? asBlocks(next.content) : [];
    const results = nextBlocks.filter((b) => b.type === 'tool_result');
    const answered = new Set(results.map((b) => b.tool_use_id));
    const missing = ids.filter((id) => !answered.has(id))
      .map((id) => ({ type: 'tool_result', tool_use_id: id, is_error: true, content: 'This tool call was not run.' }));
    if (!missing.length) continue;
    // tool_result blocks must come first in the user message
    out.push({ role: 'user', content: [...results, ...missing, ...nextBlocks.filter((b) => b.type !== 'tool_result')] });
    if (next?.role === 'user') i++;
  }
  return out;
}

export async function runClaudeTurn({ apiKey, history, userText, ctx, onStep }) {
  let messages = addUser(repair(history), [{ type: 'text', text: userText }]);

  for (let i = 0; i < MAX_STEPS; i++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      // 16000 leaves room for Claude's thinking plus several tool calls at once
      // (1024 was too small: replies got cut off in the middle of tool calls).
      body: JSON.stringify({ model: MODEL, max_tokens: 16000, system: SYSTEM_PROMPT, tools: TOOL_SCHEMAS, messages }),
    });
    if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
    const data = await res.json();

    if (data.stop_reason === 'refusal') {
      return { reply: "Sorry, I can't help with that one. I can help you choose park tickets, or connect you with a person.", history: messages };
    }

    messages = [...messages, { role: 'assistant', content: data.content }];
    const toolCalls = data.content.filter((b) => b.type === 'tool_use');

    if (!toolCalls.length) {
      const reply = data.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
      return { reply: reply || 'Sorry, I lost my train of thought. Could you say that again?', history: messages };
    }

    // Run EVERY tool call, even if the reply was cut off (stop_reason "max_tokens"),
    // so each tool_use gets a tool_result and the conversation stays valid.
    const results = [];
    for (const block of toolCalls) {
      const id = onStep({ label: stepLabel(block.name, block.input ?? {}), status: 'running' });
      let output;
      try {
        output = runTool(block.name, block.input ?? {}, ctx);
      } catch (e) {
        output = { error: `Tool failed: ${e.message}` };
      }
      onStep({ id, status: output?.error ? 'error' : 'done' });
      results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(output), ...(output?.error ? { is_error: true } : {}) });
    }
    messages = [...messages, { role: 'user', content: results }];
  }
  return { reply: 'Sorry, that took too many steps. Let me connect you with a person.', history: messages };
}
