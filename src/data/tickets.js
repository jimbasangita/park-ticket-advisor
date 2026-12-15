// Mock data for tickets bought from third-party sellers (EST, demo only).
// Each case shows a situation the agent has to handle. Seller names are
// generic on purpose.
// Demo assumption: multi-day tickets need a park reservation, and 1-day
// tickets are already tied to a date, so they don't. Real park rules change,
// so this lives in the data and not in the agent's prompt.
import { CALENDAR, LL_MULTI_PASS_PER_DAY, datesFrom, formatDate } from './prices.js';

export const PARKS = ['Castle Park', 'Adventure Park'];

const TICKETS = {
  // Valid, not linked yet, needs reservations
  'TP-1001': { type: '3-Day 1 Park Per Day', seller: 'Warehouse club', status: 'active', daysLeft: 3, hopper: false, expires: '2027-12-31', needsReservation: true, linkedTo: null },
  'TP-2002': { type: '4-Day Park Hopper', seller: 'Online travel site', status: 'active', daysLeft: 4, hopper: true, expires: '2027-09-30', needsReservation: true, linkedTo: null },
  // 1-day ticket with a fixed date: no reservation needed
  'TP-3003': { type: '1-Day 1 Park Per Day (Jun 19, 2027)', seller: 'Online travel site', status: 'active', daysLeft: 1, hopper: false, expires: '2027-06-19', date: '2027-06-19', needsReservation: false, linkedTo: null },
  // Voucher: must be exchanged with the seller before it can be used
  'TP-4004': { type: '2-Day 1 Park Per Day (voucher)', seller: 'Travel agency', status: 'voucher', daysLeft: 2, hopper: false, expires: '2027-12-31', needsReservation: true, linkedTo: null },
  // Already used
  'TP-5005': { type: '2-Day 1 Park Per Day', seller: 'Unknown reseller', status: 'used', daysLeft: 0, hopper: false, expires: '2027-08-31', needsReservation: true, linkedTo: 'another guest' },
  // Linked to someone else's account: possible resale problem
  'TP-6006': { type: '3-Day Park Hopper', seller: 'Unknown reseller', status: 'active', daysLeft: 3, hopper: true, expires: '2027-12-31', needsReservation: true, linkedTo: 'another guest' },
};

// What changes during the demo: linked tickets and reservations
const linked = new Set();
const reservations = [];
const llAdded = new Set(); // "TP-1001|2027-05-10": Lightning Lane already added for that day

// Days a ticket can get Lightning Lane: its reserved days, or its fixed date,
// minus days that already have it.
function llEligible(key) {
  const t = TICKETS[key];
  const days = t.needsReservation ? reservations.filter((r) => r.ticket_id === key).map((r) => r.date) : [t.date];
  return days.filter((d) => d && !llAdded.has(`${key}|${d}`));
}

export const normalizeId = (id) => String(id ?? '').trim().toUpperCase().replace(/^TP\s*-?\s*/, 'TP-');

export function lookupTicket(id) {
  const key = normalizeId(id);
  const t = TICKETS[key];
  if (!t) return { found: false, ticket_id: key, message: 'No ticket with this ID. It may be typed wrong, or it may not be a real ticket.' };
  return {
    found: true,
    ticket_id: key,
    type: t.type,
    seller: t.seller,
    status: t.status, // active | voucher | used
    days_left: t.daysLeft,
    park_hopper: t.hopper,
    expires: t.expires,
    needs_reservation: t.needsReservation,
    linked_to: linked.has(key) ? 'this guest' : t.linkedTo,
    reservations: reservations.filter((r) => r.ticket_id === key),
    lightning_lane_days: [...llAdded].filter((x) => x.startsWith(`${key}|`)).map((x) => x.split('|')[1]),
    lightning_lane_can_add: t.status === 'active' ? llEligible(key) : [],
    lightning_lane_price_per_day: LL_MULTI_PASS_PER_DAY,
  };
}

export function linkTicket(id) {
  const key = normalizeId(id);
  const t = TICKETS[key];
  if (!t) return { error: 'Ticket not found.' };
  if (t.status === 'voucher') return { error: 'This is a voucher. The guest must exchange it with the seller for a ticket first.' };
  if (t.status === 'used' || t.daysLeft === 0) return { error: 'This ticket has no days left.' };
  if (t.linkedTo && !linked.has(key)) return { error: 'This ticket is linked to another guest account. A person on the support team must review it.' };
  linked.add(key);
  return { ok: true, ticket_id: key, message: 'Ticket linked to this guest account.' };
}

// Park capacity (EST): sold-out days are full in both parks; the busiest
// days (tier 6) fill Castle Park first.
function parkOpen(date, park) {
  const day = CALENDAR[date];
  if (!day || day.soldOut) return false;
  if (park === 'Castle Park' && day.tier >= 6) return false;
  return true;
}

export function reservationAvailability(startDate, days) {
  return datesFrom(startDate, days).map((date) => (CALENDAR[date]
    ? { date, ...Object.fromEntries(PARKS.map((p) => [p, parkOpen(date, p) ? 'open' : 'full'])) }
    : { date, error: 'outside demo range' }));
}

export function makeReservation(id, startDate, days, park) {
  const key = normalizeId(id);
  const t = TICKETS[key];
  if (!t) return { error: 'Ticket not found.' };
  if (!linked.has(key)) return { error: 'Link the ticket to the guest account first.' };
  if (!t.needsReservation) return { error: 'This ticket does not need a reservation.' };
  if (!PARKS.includes(park)) return { error: `Park must be one of: ${PARKS.join(', ')}.` };
  if (days > t.daysLeft) return { error: `This ticket only has ${t.daysLeft} day(s) left.` };
  const dates = datesFrom(startDate, days);
  if (dates.some((d) => d > t.expires)) return { error: `This ticket expires on ${t.expires}.` };
  const full = dates.filter((d) => !parkOpen(d, park));
  if (full.length) return { error: `${park} is full on ${full.map(formatDate).join(', ')}.` };

  t.daysLeft -= days;
  const made = dates.map((date) => ({ ticket_id: key, date, park }));
  reservations.push(...made);
  return {
    ok: true,
    reserved: made.map((r) => `${formatDate(r.date)} – ${r.park}`),
    days_left_on_ticket: t.daysLeft,
    note: t.hopper ? 'Park Hopper: the reservation is for the first park of the day. You can hop to the other park after 11 a.m.' : undefined,
  };
}

// Add Lightning Lane Multi Pass to a ticket the guest already has. Returns a
// cart item: the guest still reviews and pays at checkout.
export function addLightningLane(id, dates) {
  const key = normalizeId(id);
  const t = TICKETS[key];
  if (!t) return { error: 'Ticket not found.' };
  if (t.status !== 'active') return { error: 'Lightning Lane can only be added to an active ticket.' };
  if (!linked.has(key)) return { error: 'Link the ticket to the guest account first.' };
  const eligible = llEligible(key);
  if (!eligible.length) {
    return { error: t.needsReservation
      ? 'No reserved days without Lightning Lane. Reserve park days first: Lightning Lane is added per park day.'
      : 'This ticket already has Lightning Lane.' };
  }
  const want = dates?.length ? dates : eligible;
  const bad = want.filter((d) => !eligible.includes(d));
  if (bad.length) return { error: `Can't add Lightning Lane on ${bad.join(', ')}. Days you can add: ${eligible.join(', ')}.` };

  want.forEach((d) => llAdded.add(`${key}|${d}`));
  const sorted = [...want].sort();
  return {
    ok: true,
    item: {
      name: `Lightning Lane Multi Pass add-on (ticket ${key})`,
      subtitle: `${sorted.map(formatDate).join(', ')} · 1 guest`,
      dates: sorted, days: sorted.length, adults: 0, kids: 0, guests: 1,
      hopper: false, lightningLane: false, addOn: true,
      lines: [{ label: `Lightning Lane Multi Pass × ${sorted.length} day${sorted.length > 1 ? 's' : ''}`, qty: 1, each: LL_MULTI_PASS_PER_DAY * sorted.length }],
      total: LL_MULTI_PASS_PER_DAY * sorted.length,
    },
  };
}
