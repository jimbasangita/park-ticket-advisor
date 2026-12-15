// Demo agent: works with NO API key. It reads simple answers with rules,
// then calls the SAME tools as the Claude agent, so the class sees the
// same tool steps and the same cart update.
import { runTool, stepLabel } from './tools.js';
import { formatDate } from '../data/prices.js';

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (n) => String(n).padStart(2, '0');

export const DEMO_START = { stage: 'collect' };

function parse(text, state) {
  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const t = text.toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (w) => WORDS[w]);
  const s = { ...state };

  const a = t.match(/(\d+)\s*(adults?|grown[- ]?ups?)/);
  const k = t.match(/(\d+)\s*(kids?|child(ren)?)/);
  if (a) s.adults = +a[1];
  if (k) s.kids = +k[1];
  if (a && !k && s.kids === undefined) s.kids = 0;
  if (/\bno kids\b|\bjust adults\b/.test(t)) s.kids = 0;

  let m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:\s*(?:-|–|to|through)\s*(\d{1,2}))?/);
  if (m) {
    s.startDate = `2027-${pad(MONTHS[m[1]])}-${pad(+m[2])}`;
    if (m[3] && +m[3] > +m[2]) s.days = Math.min(5, +m[3] - +m[2] + 1);
  } else {
    m = t.match(/\b(1[0-2]|[1-9])\/(\d{1,2})(?:\s*(?:-|–|to)\s*(?:(?:1[0-2]|[1-9])\/)?(\d{1,2}))?/);
    if (m) {
      s.startDate = `2027-${pad(+m[1])}-${pad(+m[2])}`;
      if (m[3] && +m[3] > +m[2]) s.days = Math.min(5, +m[3] - +m[2] + 1);
    }
  }
  const d = t.match(/(\d)\s*-?\s*days?/);
  if (d) s.days = Math.min(5, Math.max(1, +d[1]));
  if (/\bone day\b|\bsingle day\b/.test(t)) s.days = 1;

  const b = t.match(/\$\s*(\d[\d,]*)/) || t.match(/budget[^\d]*(\d[\d,]*)/);
  if (b) s.budget = +b[1].replace(/,/g, '');
  else if (state.asked === 'budget') {
    const n = t.match(/(\d[\d,]{1,})/);
    if (n) s.budget = +n[1].replace(/,/g, '');
    if (/no budget|any|doesn.?t matter/.test(t)) s.budget = 0;
  }

  if (state.asked === 'prefs') {
    if (/^\s*(yes|yeah|yep|sure|both)\b/.test(t)) { s.hopper = true; s.ll = true; }
    else if (/^\s*(no|nope|neither)\b/.test(t)) { s.hopper = false; s.ll = false; }
    else {
      s.hopper = /both|hopper|two parks|2 parks/.test(t) && !/one park|no hopper/.test(t);
      s.ll = /lightning|shorter|skip|lines|wait/.test(t) && !/(no|don.?t|not)\b.{0,20}(lightning|lines|wait)/.test(t);
    }
  }
  return s;
}

function nextQuestion(s) {
  if (s.adults === undefined) return ['party', 'How many adults (age 10+) and kids (age 3–9) are going? For example: "2 adults, 2 kids".'];
  if (!s.startDate) return ['dates', 'What date do you want to start, and for how many days (1–5)? For example: "March 14, 2 days". This demo covers all of 2027.'];
  if (!s.days) return ['dates', 'How many days do you want to visit (1–5)?'];
  if (s.budget === undefined) return ['budget', 'What is your total budget for tickets?'];
  if (s.hopper === undefined) return ['prefs', 'Two quick ones: do you want to visit both parks on the same day (Park Hopper)? And do you want shorter ride lines (Lightning Lane, about $35 per person per day)?'];
  return null;
}

async function tool(name, input, ctx, onStep) {
  const id = onStep({ label: stepLabel(name, input), status: 'running' });
  await sleep(600);
  const out = runTool(name, input, ctx);
  onStep({ id, status: out?.error ? 'error' : 'done' });
  return out;
}

export async function runDemoTurn({ state, userText, ctx, onStep }) {
  const t = userText.toLowerCase();

  // Human oversight rules
  const special = t.match(/refund|cancel|change my|wheelchair|accessib|disab|complain|human|real person|manager|group of (\d+)/);
  const bigGroup = special?.[1] && +special[1] >= 10;
  const llOnly = special?.[0] === 'change my' && /lightning/.test(t); // adding Lightning Lane is handled below
  if (special && !llOnly && (!special[1] || bigGroup)) {
    const reason = bigGroup ? 'group of 10+' : special[0];
    await tool('escalate_to_human', { reason }, ctx, onStep);
    return { state, reply: `That's something a team member should handle (${reason}). I've passed you to support, and they'll reach out soon. Anything else I can help with on tickets?` };
  }

  if (/start over|reset/.test(t)) return { state: { ...DEMO_START }, reply: 'Sure, let\'s start over. How many adults and kids are going?' };

  // Third-party tickets: link the ticket and make park reservations
  const idMatch = t.match(/\btp\s*-?\s*(\d{4})\b/);
  const aboutReservations = /third[- ]?party|reseller|reservation|reserve|link (my )?ticket|ticket id|bought (them|tickets?|it) (from|at|through)/.test(t)
    || /lightning.*\b(my|existing|our)\b.*tickets?|\b(my|existing|our)\b.*tickets?.*lightning/.test(t);
  if (state.stage?.startsWith('reserve') || aboutReservations || idMatch) {
    return reserveTurn(state, userText, t, idMatch, ctx, onStep);
  }

  // Waiting for the customer to accept the recommendation
  if (state.stage === 'confirm') {
    const r = state.rec;
    if (/option|other|compare|show/.test(t)) {
      const list = state.options.map((o) => `• ${o.name}: $${o.total}`).join('\n');
      return { state, reply: `Here are all the options for your dates:\n${list}\n\nWhich one would you like?`, buttons: ['Add recommended to cart', 'Start over'] };
    }
    let pick = r;
    if (/hopper/.test(t) && /lightning/.test(t)) pick = state.options.find((o) => o.hopper && o.lightning_lane);
    else if (/lightning/.test(t)) pick = state.options.find((o) => !o.hopper && o.lightning_lane);
    else if (/hopper/.test(t)) pick = state.options.find((o) => o.hopper && !o.lightning_lane);
    else if (/basic|cheap/.test(t)) pick = state.options.find((o) => !o.hopper && !o.lightning_lane);
    if (/add|yes|book|sounds good|ok|sure|cart|that one/.test(t) || pick !== r) {
      const out = await tool('build_cart', {
        adults: state.adults, kids: state.kids, start_date: state.startDate, days: state.days,
        hopper: pick.hopper, lightning_lane: pick.lightning_lane,
      }, ctx, onStep);
      if (out.error) return { state, reply: out.error };
      return { state: { ...DEMO_START }, reply: `Done! ${pick.name} for your group is in your cart ($${out.cart_total}). Please review the cart and pay when you're ready. I never take payment for you.` };
    }
    return { state, reply: 'Would you like me to add it to your cart, or see other options?', buttons: ['Add to cart', 'Show all options'] };
  }

  // Collect trip details
  let s = parse(userText, state);

  // Check availability as soon as we know the date, before asking anything else
  if (s.startDate) {
    const span = s.days ?? 1;
    const key = `${s.startDate}|${span}`;
    if (s.checked !== key) {
      const avail = await tool('check_availability', { start_date: s.startDate, days: span }, ctx, onStep);
      if (!avail.available) {
        const why = avail.outside_range.length ? 'Those dates are outside this demo (2027 only).' : `Sorry, tickets are sold out on ${avail.sold_out.map(formatDate).join(' and ')}.`;
        return { state: { ...s, startDate: undefined, days: undefined, checked: undefined, asked: 'dates' }, reply: `${why} Could you pick a different start date?` };
      }
      s = { ...s, checked: key };
    }
  }

  const q = nextQuestion(s);
  if (q) {
    s.asked = q[0];
    return { state: s, reply: q[1] };
  }

  if (s.adults + s.kids >= 10) {
    await tool('escalate_to_human', { reason: 'group of 10+' }, ctx, onStep);
    return { state: { ...DEMO_START }, reply: 'Groups of 10 or more get special help. I\'ve passed you to our group sales team.' };
  }

  // Availability was already checked above, as soon as the dates were known
  await tool('get_prices', { start_date: s.startDate, days: s.days }, ctx, onStep);
  const rec = await tool('recommend_bundle', {
    adults: s.adults, kids: s.kids, start_date: s.startDate, days: s.days,
    budget: s.budget, wants_both_parks: s.hopper, wants_short_lines: s.ll,
  }, ctx, onStep);
  if (rec.error) return { state: s, reply: rec.error };

  return {
    state: { ...s, stage: 'confirm', rec: rec.recommended, options: rec.all_options },
    reply: `My recommendation: ${rec.recommended.name} for ${s.adults} adult${s.adults !== 1 ? 's' : ''}${s.kids ? ` and ${s.kids} kid${s.kids !== 1 ? 's' : ''}` : ''}, ${rec.recommended.dates}.\nTotal: $${rec.recommended.total}.\n${rec.note}`,
    buttons: ['Add to cart', 'Show all options'],
  };
}

// ---- Third-party ticket flow: look up → link → pick dates and park → confirm → reserve ----
const PARK_NAMES = ['Castle Park', 'Adventure Park'];
const parkFrom = (t) => (/castle/.test(t) ? 'Castle Park' : /adventure/.test(t) ? 'Adventure Park' : undefined);

async function reserveTurn(state, userText, t, idMatch, ctx, onStep) {
  let s = state.stage?.startsWith('reserve') ? { ...state } : { stage: 'reserve' };
  const askedLL = /lightning|shorter lines|skip the lines/.test(t) && s.stage !== 'reserve_ll';
  if (askedLL) s.wantLL = true;

  // Offered Lightning Lane: waiting for yes or no
  if (s.stage === 'reserve_ll' && !idMatch) {
    if (/^\s*(yes|yeah|yep|sure|ok|add|please)/.test(t)) {
      if (s.needLink) {
        const linked = await tool('link_ticket', { ticket_id: s.ticketId }, ctx, onStep);
        if (linked.error) return { state: { ...DEMO_START }, reply: linked.error };
      }
      const out = await tool('add_lightning_lane', { ticket_id: s.ticketId }, ctx, onStep);
      if (out.error) return { state: { ...DEMO_START }, reply: out.error };
      return { state: { ...DEMO_START }, reply: `Done! Lightning Lane for ${out.added_days.map(formatDate).join(', ')} is in your cart ($${out.cart_total_for_add_on}). Please review the cart and pay when you're ready.` };
    }
    return { state: { ...DEMO_START }, reply: 'No problem. Enjoy your visit! Anything else I can help with?' };
  }

  // 1) Get the ticket ID, look it up and link it
  const lookId = idMatch ? `TP-${idMatch[1]}` : (askedLL ? s.ticketId : undefined);
  if (lookId && (lookId !== s.ticketId || askedLL)) {
    const id = lookId;
    const info = await tool('lookup_ticket', { ticket_id: id }, ctx, onStep);
    if (!info.found) {
      return { state: { stage: 'reserve' }, reply: `I couldn't find a ticket with the ID ${id}. Could you check the ID and send it again? It's on your ticket or the seller's email, and starts with TP.` };
    }
    if (info.status === 'voucher') {
      return { state: { ...DEMO_START }, reply: `${id} is a voucher from a ${info.seller.toLowerCase()}, not a ticket yet. Please exchange it with the seller for a ticket ID, then come back and I'll link it and make your reservation.` };
    }
    if (info.status === 'used' || info.days_left === 0 || (info.linked_to && info.linked_to !== 'this guest')) {
      const why = info.status === 'used' || info.days_left === 0 ? 'has already been used' : 'is linked to another guest account';
      await tool('escalate_to_human', { reason: `third-party ticket ${id} ${why}` }, ctx, onStep);
      return { state: { ...DEMO_START }, reply: `I'm sorry, ${id} ${why}, so I can't use it for a reservation. I've passed this to our support team to review. It's also worth contacting the seller you bought it from.` };
    }
    if (!info.needs_reservation) {
      const base = `Good news: ${id} is a valid ${info.type} ticket. It's already tied to its date, so you don't need a reservation.`;
      if (!info.lightning_lane_can_add.length) return { state: { ...DEMO_START }, reply: `${base} It already has Lightning Lane too, so you're all set.` };
      return offerLL({ ticketId: id, needLink: info.linked_to !== 'this guest' }, info, `${base}${s.wantLL ? '' : ' Just bring the ticket to the park.'}`, s.wantLL);
    }
    if (info.linked_to !== 'this guest') {
      const linked = await tool('link_ticket', { ticket_id: id }, ctx, onStep);
      if (linked.error) return { state: { ...DEMO_START }, reply: linked.error };
    }
    const wantLL = s.wantLL;
    s = { stage: 'reserve', ticketId: id, daysLeft: info.days_left, hopper: info.park_hopper, expires: info.expires, wantLL };
    if (wantLL && info.lightning_lane_can_add.length) {
      return offerLL({ ticketId: id }, info, `${id} is linked to your account.`, true);
    }
    if (wantLL && !info.reservations.length && !parse(userText, {}).startDate) {
      return { state: s, reply: `${id} is a valid ${info.type} ticket, and I've linked it to your account. Lightning Lane is added per park day, so let's reserve your days first, then I'll add it.\n\nWhich date do you want to start, how many days (up to ${info.days_left}), and which park: ${PARK_NAMES.join(' or ')}?` };
    }
    if (wantLL && info.reservations.length) {
      const has = `${id} already has Lightning Lane on ${info.lightning_lane_days.map(formatDate).join(', ')}.`;
      if (!info.days_left) return { state: { ...DEMO_START }, reply: `${has} You're all set!` };
      return { state: s, reply: `${has} It has ${info.days_left} more day${info.days_left !== 1 ? 's' : ''} you can reserve. Pick a date and park (${PARK_NAMES.join(' or ')}), and I can add Lightning Lane for that day too.` };
    }
    if (!parse(userText, {}).startDate) {
      return { state: s, reply: `Found it: ${id} is a valid ${info.type} ticket with ${info.days_left} day${info.days_left !== 1 ? 's' : ''} left (use by ${formatDate(info.expires)}, 2027). I've linked it to your account.\n\nWhich date do you want to start, how many days, and which park: ${PARK_NAMES.join(' or ')}?${info.park_hopper ? ' (With Park Hopper you pick your first park and can hop after 11 a.m.)' : ''}` };
    }
  }

  if (!s.ticketId) {
    return { state: s, reply: "I can help with that. What's the ticket ID on your ticket or the seller's email? It starts with TP, for example TP-1001." };
  }

  // 2) Waiting for the customer to confirm
  if (s.stage === 'reserve_confirm') {
    if (/^\s*(yes|yeah|yep|sure|ok|book|confirm|sounds good|do it)/.test(t)) {
      const out = await tool('make_reservation', { ticket_id: s.ticketId, start_date: s.startDate, days: s.days, park: s.park }, ctx, onStep);
      if (out.error) return { state: { ...s, stage: 'reserve', startDate: undefined }, reply: `${out.error} Could you pick another date?` };
      const n = out.reserved.length;
      return {
        state: { stage: 'reserve_ll', ticketId: s.ticketId },
        reply: `You're all set! Reserved:\n${out.reserved.map((r) => `• ${r}`).join('\n')}\n${out.days_left_on_ticket ? `Your ticket still has ${out.days_left_on_ticket} day${out.days_left_on_ticket !== 1 ? 's' : ''} left to reserve later.\n` : ''}${out.note ? `${out.note}\n` : ''}\nWant shorter ride lines? I can add Lightning Lane for ${n === 1 ? 'that day' : `those ${n} days`} ($35 per day, $${35 * n} total).`,
        buttons: ['Add Lightning Lane', 'No thanks'],
      };
    }
    s = { ...s, stage: 'reserve' }; // they changed something: read the new details below
    if (/another|different|other|change/.test(t) && !parse(userText, {}).startDate) {
      return { state: { ...s, startDate: undefined }, reply: 'Sure. Which date do you want to start instead?' };
    }
  }

  // 3) Collect dates and park
  const p = parse(userText, {});
  if (p.startDate) { s.startDate = p.startDate; s.days = p.days ?? s.days; }
  else if (p.days) s.days = p.days;
  s.park = parkFrom(t) ?? s.park;
  if (!s.startDate) return { state: s, reply: `Which date do you want to start? Your ticket has ${s.daysLeft} day${s.daysLeft !== 1 ? 's' : ''} left.` };
  s.days = Math.min(s.days ?? s.daysLeft, s.daysLeft);

  const avail = await tool('check_reservation_availability', { start_date: s.startDate, days: s.days }, ctx, onStep);
  if (avail.some((d) => d.error)) return { state: { ...s, startDate: undefined }, reply: 'Those dates are outside this demo (2027 only). Could you pick another start date?' };
  if (avail.at(-1).date > s.expires) {
    return { state: { ...s, startDate: undefined }, reply: `Your ticket expires on ${formatDate(s.expires)}, so please pick dates before then.` };
  }
  const openIn = (park) => avail.every((d) => d[park] === 'open');
  const table = avail.map((d) => `• ${formatDate(d.date)}: ${PARK_NAMES.map((pk) => `${pk} ${d[pk]}`).join(', ')}`).join('\n');

  if (!PARK_NAMES.some(openIn)) {
    return { state: { ...s, startDate: undefined }, reply: `Sorry, no park is open on every one of those days:\n${table}\n\nCould you pick a different start date?` };
  }
  if (!s.park) {
    return { state: s, reply: `Here's what's open:\n${table}\n\nWhich park would you like: ${PARK_NAMES.join(' or ')}?` };
  }
  if (!openIn(s.park)) {
    const other = PARK_NAMES.find((pk) => pk !== s.park);
    if (openIn(other)) return { state: { ...s, park: undefined }, reply: `${s.park} is full on some of those days:\n${table}\n\n${other} is open on all of them. Want ${other} instead, or a different date?` };
    return { state: { ...s, startDate: undefined }, reply: `Both parks are full on some of those days:\n${table}\n\nCould you pick a different date?` };
  }

  const dates = avail.map((d) => formatDate(d.date)).join(', ');
  return {
    state: { ...s, stage: 'reserve_confirm' },
    reply: `${s.park} is open on ${dates}. Shall I book ${s.days} day${s.days !== 1 ? 's' : ''} at ${s.park} with ticket ${s.ticketId}?`,
    buttons: ['Yes, book it', 'Pick another date'],
  };
}

// Offer Lightning Lane for a ticket's eligible days and wait for yes/no
function offerLL(base, info, intro, asked) {
  const days = info.lightning_lane_can_add;
  const total = info.lightning_lane_price_per_day * days.length;
  const ask = asked
    ? `I can add Lightning Lane Multi Pass for ${days.map(formatDate).join(', ')}: $${info.lightning_lane_price_per_day} per day, $${total} total for this ticket. It goes in your cart and you pay at checkout. Add it?`
    : `Want shorter ride lines? I can add Lightning Lane for $${total}.`;
  return { state: { stage: 'reserve_ll', ...base }, reply: `${intro}\n\n${ask}`, buttons: ['Add Lightning Lane', 'No thanks'] };
}
