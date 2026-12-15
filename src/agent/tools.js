// The agent's tools. Each tool has a schema (for Claude) and a function
// that runs in the browser against the mock data.
import { CALENDAR, datesFrom, formatDate, quote } from '../data/prices.js';
import { PARKS, lookupTicket, linkTicket, reservationAvailability, makeReservation, addLightningLane } from '../data/tickets.js';

export const TOOL_SCHEMAS = [
  {
    name: 'get_prices',
    description: 'Look up the price tier and adult 1-day price for each date in a range. Also returns the season (for example spring break, graduation season, summer) that explains why the date costs what it does. Dates are YYYY-MM-DD, Jan 1 – Dec 31, 2027.',
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string' },
        days: { type: 'integer', minimum: 1, maximum: 5 },
      },
      required: ['start_date', 'days'],
    },
  },
  {
    name: 'check_availability',
    description: 'Check whether tickets are sold out on any date in a range.',
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string' },
        days: { type: 'integer', minimum: 1, maximum: 5 },
      },
      required: ['start_date', 'days'],
    },
  },
  {
    name: 'recommend_bundle',
    description: 'Price the possible ticket bundles for a party and pick the best one for their budget and priorities.',
    input_schema: {
      type: 'object',
      properties: {
        adults: { type: 'integer', description: 'Guests age 10+' },
        kids: { type: 'integer', description: 'Guests age 3–9' },
        start_date: { type: 'string' },
        days: { type: 'integer', minimum: 1, maximum: 5 },
        budget: { type: 'number', description: 'Total budget in USD; 0 if none' },
        wants_both_parks: { type: 'boolean' },
        wants_short_lines: { type: 'boolean' },
      },
      required: ['adults', 'kids', 'start_date', 'days', 'budget', 'wants_both_parks', 'wants_short_lines'],
    },
  },
  {
    name: 'build_cart',
    description: 'Put a bundle in the customer cart on the website. Only call after the customer agrees. The customer pays themselves.',
    input_schema: {
      type: 'object',
      properties: {
        adults: { type: 'integer' },
        kids: { type: 'integer' },
        start_date: { type: 'string' },
        days: { type: 'integer' },
        hopper: { type: 'boolean' },
        lightning_lane: { type: 'boolean' },
      },
      required: ['adults', 'kids', 'start_date', 'days', 'hopper', 'lightning_lane'],
    },
  },
  // ---- Tickets bought from a third-party seller: link them and make park reservations ----
  {
    name: 'lookup_ticket',
    description: 'Look up a ticket by its ticket ID (for example TP-1001), including tickets bought from a third-party seller. Returns whether it is real, its status (active, voucher or used), type, days left, expiry date, whether it needs a park reservation, which account it is linked to, and any reservations. Never tell the customer a ticket is valid without calling this first.',
    input_schema: {
      type: 'object',
      properties: { ticket_id: { type: 'string' } },
      required: ['ticket_id'],
    },
  },
  {
    name: 'link_ticket',
    description: "Link an active ticket to the customer's account so it can be used for reservations. Fails for vouchers, used tickets, and tickets already linked to another guest.",
    input_schema: {
      type: 'object',
      properties: { ticket_id: { type: 'string' } },
      required: ['ticket_id'],
    },
  },
  {
    name: 'check_reservation_availability',
    description: `Check which parks (${PARKS.join(', ')}) have reservations open on each date in a range. Dates are YYYY-MM-DD in 2027.`,
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string' },
        days: { type: 'integer', minimum: 1, maximum: 5 },
      },
      required: ['start_date', 'days'],
    },
  },
  {
    name: 'make_reservation',
    description: 'Reserve park days for a linked ticket, one park per day, on consecutive dates. Only call after the customer confirms the dates and the park.',
    input_schema: {
      type: 'object',
      properties: {
        ticket_id: { type: 'string' },
        start_date: { type: 'string' },
        days: { type: 'integer', minimum: 1, maximum: 5 },
        park: { type: 'string', enum: PARKS },
      },
      required: ['ticket_id', 'start_date', 'days', 'park'],
    },
  },
  {
    name: 'add_lightning_lane',
    description: "Add Lightning Lane Multi Pass (shorter ride lines, $35 per day) to a ticket the customer already has, including a third-party ticket. The ticket must be active and linked. It can be added to the ticket's reserved days, or its fixed date for a 1-day ticket; lookup_ticket lists these as lightning_lane_can_add. Leave dates out to add all of them. Puts the add-on in the cart: the customer pays at checkout. Only call after the customer agrees to the price.",
    input_schema: {
      type: 'object',
      properties: {
        ticket_id: { type: 'string' },
        dates: { type: 'array', items: { type: 'string' }, description: 'YYYY-MM-DD days to add. Optional.' },
      },
      required: ['ticket_id'],
    },
  },
  {
    name: 'escalate_to_human',
    description: 'Hand the customer to a human support agent. Use for refunds, changes to existing tickets (except adding Lightning Lane, which add_lightning_lane handles), accessibility needs, groups of 10 or more, complaints, a third-party ticket that is invalid, used or linked to another guest, a voucher the seller will not exchange, a dispute with a seller, or anything you cannot handle.',
    input_schema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
    },
  },
];

export function runTool(name, input, ctx) {
  switch (name) {
    case 'get_prices': {
      const dates = datesFrom(input.start_date, input.days);
      return dates.map((k) => (CALENDAR[k]
        ? { date: k, tier: CALENDAR[k].tier, adult_1day_price: CALENDAR[k].adultPrice, season: CALENDAR[k].season, holiday: CALENDAR[k].holiday }
        : { date: k, error: 'outside demo range' }));
    }
    case 'check_availability': {
      const dates = datesFrom(input.start_date, input.days);
      const soldOut = dates.filter((k) => CALENDAR[k]?.soldOut);
      const outside = dates.filter((k) => !CALENDAR[k]);
      return { available: !soldOut.length && !outside.length, sold_out: soldOut, outside_range: outside };
    }
    case 'recommend_bundle': {
      const base = { startDate: input.start_date, days: input.days, adults: input.adults, kids: input.kids };
      const options = [
        quote({ ...base, hopper: false, lightningLane: false }),
        quote({ ...base, hopper: true, lightningLane: false }),
        quote({ ...base, hopper: false, lightningLane: true }),
        quote({ ...base, hopper: true, lightningLane: true }),
      ];
      if (options[0].error) return { error: options[0].error };
      const wanted = options.find((o) => o.hopper === !!input.wants_both_parks && o.lightningLane === !!input.wants_short_lines);
      const budget = input.budget || Infinity;
      let pick = wanted;
      let note = 'Matches all your priorities and fits your budget.';
      if (wanted.total > budget) {
        const fits = options.filter((o) => o.total <= budget)
          .sort((a, b) => score(b, input) - score(a, input) || b.total - a.total);
        if (fits.length) {
          pick = fits[0];
          note = `Your ideal bundle is $${wanted.total}, which is over budget. This is the best option under $${budget}.`;
        } else {
          note = `Even the basic bundle ($${options[0].total}) is over your $${budget} budget.`;
          pick = options[0];
        }
      }
      return {
        recommended: summarize(pick),
        note,
        ideal_total: wanted.total,
        all_options: options.map(summarize),
      };
    }
    case 'build_cart': {
      const q = quote({
        startDate: input.start_date, days: input.days, adults: input.adults, kids: input.kids,
        hopper: input.hopper, lightningLane: input.lightning_lane,
      });
      if (q.error) return { error: q.error };
      ctx.addToCart(q);
      return { ok: true, cart_total: q.total, message: 'Added to cart. Customer must review and pay.' };
    }
    case 'lookup_ticket':
      return lookupTicket(input.ticket_id);
    case 'link_ticket':
      return linkTicket(input.ticket_id);
    case 'check_reservation_availability':
      return reservationAvailability(input.start_date, input.days);
    case 'make_reservation': {
      const out = makeReservation(input.ticket_id, input.start_date, input.days, input.park);
      if (out.ok) ctx.notify?.(`Reservation confirmed: ${out.reserved.join(', ')}`);
      return out;
    }
    case 'add_lightning_lane': {
      const out = addLightningLane(input.ticket_id, input.dates);
      if (out.error) return out;
      ctx.addToCart(out.item);
      return { ok: true, added_days: out.item.dates, cart_total_for_add_on: out.item.total, message: 'Added to cart. Customer must review and pay.' };
    }
    case 'escalate_to_human': {
      ctx.escalate(input.reason);
      return { ok: true, message: 'Support ticket created. A team member will reach out.' };
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}

function score(o, input) {
  return (o.hopper === !!input.wants_both_parks ? 1 : 0) + (o.lightningLane === !!input.wants_short_lines ? 1 : 0);
}

function summarize(q) {
  return {
    name: q.name + (q.lightningLane ? ' + Lightning Lane' : ''),
    hopper: q.hopper, lightning_lane: q.lightningLane, total: q.total,
    dates: q.dates.map(formatDate).join(' – '),
  };
}

// Short labels for the "What the agent is doing" panel
export function stepLabel(name, input) {
  switch (name) {
    case 'get_prices': return `get_prices(${input.start_date}, ${input.days} day${input.days > 1 ? 's' : ''})`;
    case 'check_availability': return `check_availability(${input.start_date})`;
    case 'recommend_bundle': return `recommend_bundle(${input.adults}A ${input.kids}K, budget $${input.budget})`;
    case 'build_cart': return 'build_cart → website cart updated';
    case 'lookup_ticket': return `lookup_ticket(${input.ticket_id})`;
    case 'link_ticket': return `link_ticket(${input.ticket_id}) → linked to account`;
    case 'check_reservation_availability': return `check_reservation_availability(${input.start_date}, ${input.days} day${input.days > 1 ? 's' : ''})`;
    case 'make_reservation': return `make_reservation(${input.ticket_id}, ${input.start_date}, ${input.park})`;
    case 'add_lightning_lane': return `add_lightning_lane(${input.ticket_id}) → website cart updated`;
    case 'escalate_to_human': return `escalate_to_human("${input.reason}")`;
    default: return name;
  }
}
