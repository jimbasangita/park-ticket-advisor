// Mock price data for the class prototype.
// Adult 1-day tier prices, multi-day prices, Park Hopper starting price and
// Lightning Lane Multi Pass price are based on published Disneyland Resort
// prices after the Oct 2026 increase (news coverage, Dec 2026).
// Values marked EST are our estimates for the demo.

export const TIER_PRICES = { 0: 104, 1: 134, 2: 154, 3: 174, 4: 189, 5: 199, 6: 224 };
export const MULTI_DAY_PRICES = { 2: 335, 3: 425, 4: 480, 5: 520 };
export const LL_MULTI_PASS_PER_DAY = 35; // pre-arrival price
export const CHILD_DISCOUNT_PER_DAY = 6; // EST: kids (ages 3–9) pay a bit less

// Park Hopper: $75 for 1 day (published starting price). Multi-day is EST,
// tuned so a 5-day hopper matches the published $655 total.
export function hopperAddOn(days) {
  return days === 1 ? 75 : 75 + 15 * (days - 1);
}

// ---- Mock calendar: Jan 1 – Dec 31, 2027 (EST) ----
// Dynamic pricing works like demand forecasting: each day gets a demand
// score, and the score sets the price tier (0 = quiet, 6 = peak).
//   tier = day-of-week demand + season demand, then holiday minimums apply.

// 1) Weekends are busier than midweek.
const DAY_OF_WEEK_DEMAND = { 0: 3, 1: 1, 2: 0, 3: 0, 4: 1, 5: 2, 6: 4 }; // Sun..Sat

// 2) Seasons: school breaks, graduation and summer push demand up;
//    back-to-school and early November are quiet. If seasons overlap,
//    the biggest boost wins. Dates are inclusive (MM-DD).
export const SEASONS = [
  { from: '01-01', to: '01-03', boost: 4, label: 'Winter break (end)' },
  { from: '01-04', to: '01-14', boost: 0, label: 'Post-holiday low season' },
  { from: '01-15', to: '01-18', boost: 2, label: 'MLK Day weekend' },
  { from: '01-19', to: '02-11', boost: 0, label: 'Winter low season' },
  { from: '02-12', to: '02-21', boost: 2, label: "Presidents' Day week (school break)" },
  { from: '02-22', to: '03-12', boost: 1, label: 'Late winter' },
  { from: '03-13', to: '04-11', boost: 2, label: 'Spring break' },
  { from: '03-20', to: '04-04', boost: 3, label: 'Easter / peak spring break' },
  { from: '04-12', to: '05-20', boost: 1, label: 'Spring shoulder season' },
  { from: '05-21', to: '06-11', boost: 2, label: 'Graduation season (Grad Nite, school ends)' },
  { from: '05-28', to: '05-31', boost: 3, label: 'Memorial Day weekend' },
  { from: '06-12', to: '08-15', boost: 3, label: 'Summer vacation' },
  { from: '07-01', to: '07-05', boost: 4, label: 'Fourth of July week' },
  { from: '08-16', to: '09-23', boost: 0, label: 'Back to school (quiet)' },
  { from: '09-03', to: '09-06', boost: 2, label: 'Labor Day weekend' },
  { from: '09-24', to: '10-31', boost: 1, label: 'Halloween season' },
  { from: '11-01', to: '11-19', boost: 0, label: 'Early November low season' },
  { from: '11-20', to: '11-28', boost: 3, label: 'Thanksgiving week' },
  { from: '11-29', to: '12-10', boost: 1, label: 'Holiday season' },
  { from: '12-11', to: '12-17', boost: 2, label: 'Holiday season (schools let out)' },
  { from: '12-18', to: '12-31', boost: 4, label: 'Winter break' },
];

// 3) Holidays: a minimum tier, even if the formula says lower.
const HOLIDAY_MIN_TIER = {
  '2027-01-01': 6, '2027-01-02': 6, '2027-01-03': 5, // New Year
  '2027-01-18': 4, // MLK Day
  '2027-02-13': 6, '2027-02-14': 6, '2027-02-15': 5, // Valentine's + Presidents' Day
  '2027-03-28': 6, // Easter Sunday
  '2027-05-31': 5, // Memorial Day
  '2027-07-03': 6, '2027-07-04': 6, '2027-07-05': 5, // Independence Day (observed Mon)
  '2027-09-06': 4, // Labor Day
  '2027-10-31': 5, // Halloween
  '2027-11-25': 6, '2027-11-26': 6, '2027-11-27': 6, // Thanksgiving weekend
  '2027-12-24': 6, '2027-12-25': 6, '2027-12-26': 6, '2027-12-31': 6, // Christmas + NYE
};

// 4) Some peak days sell out (EST).
const SOLD_OUT = new Set([
  '2027-02-14', '2027-03-20', '2027-03-27', '2027-03-28',
  '2027-05-29', '2027-07-03', '2027-07-04',
  '2027-11-27', '2027-12-25', '2027-12-26', '2027-12-31',
]);

export function toKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// The season with the biggest boost on this date
function seasonFor(key) {
  const md = key.slice(5);
  return SEASONS.filter((s) => md >= s.from && md <= s.to)
    .reduce((best, s) => (!best || s.boost > best.boost ? s : best), null);
}

function tierFor(d) {
  const key = toKey(d);
  const season = seasonFor(key);
  const demand = DAY_OF_WEEK_DEMAND[d.getDay()] + (season?.boost ?? 0);
  const tier = Math.min(6, Math.max(0, demand));
  return Math.max(tier, HOLIDAY_MIN_TIER[key] ?? 0);
}

export const CALENDAR = (() => {
  const days = {};
  for (let d = new Date(2027, 0, 1); d <= new Date(2027, 11, 31); d.setDate(d.getDate() + 1)) {
    const key = toKey(d);
    const tier = tierFor(d);
    days[key] = {
      date: key, tier, adultPrice: TIER_PRICES[tier], soldOut: SOLD_OUT.has(key),
      season: seasonFor(key)?.label ?? 'Regular season',
      holiday: HOLIDAY_MIN_TIER[key] !== undefined,
    };
  }
  return days;
})();

export function datesFrom(startKey, days) {
  const out = [];
  const d = fromKey(startKey);
  for (let i = 0; i < days; i++) {
    out.push(toKey(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export function formatDate(key) {
  return fromKey(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// Price one bundle for a whole party.
export function quote({ startDate, days, adults, kids, hopper, lightningLane }) {
  const dates = datesFrom(startDate, days);
  const missing = dates.filter((k) => !CALENDAR[k]);
  if (missing.length) return { error: 'Only Jan 1 – Dec 31, 2027 is available in this demo.' };
  const soldOut = dates.filter((k) => CALENDAR[k].soldOut);
  if (soldOut.length) return { error: `Sold out on ${soldOut.map(formatDate).join(', ')}.`, soldOut };

  const baseAdult = days === 1 ? CALENDAR[startDate].adultPrice : MULTI_DAY_PRICES[days];
  const baseChild = baseAdult - CHILD_DISCOUNT_PER_DAY * days;
  const hop = hopper ? hopperAddOn(days) : 0;
  const ll = lightningLane ? LL_MULTI_PASS_PER_DAY * days : 0;

  const name = `${days}-Day ${hopper ? 'Park Hopper' : '1 Park Per Day'}`;
  const lines = [];
  if (adults > 0) lines.push({ label: `${name} – Adult`, qty: adults, each: baseAdult + hop });
  if (kids > 0) lines.push({ label: `${name} – Child (3–9)`, qty: kids, each: baseChild + hop });
  if (lightningLane) lines.push({ label: `Lightning Lane Multi Pass × ${days} day${days > 1 ? 's' : ''}`, qty: adults + kids, each: ll });
  const total = lines.reduce((s, l) => s + l.qty * l.each, 0);
  return {
    name, startDate, days, dates, adults, kids, hopper, lightningLane,
    tier: days === 1 ? CALENDAR[startDate].tier : null,
    lines, total,
  };
}
