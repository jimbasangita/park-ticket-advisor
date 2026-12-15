import React, { useMemo, useState } from 'react';
import { CALENDAR, TIER_PRICES, MULTI_DAY_PRICES, datesFrom, formatDate, quote, toKey } from '../data/prices.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PROGRESS = ['Guests', 'Days', 'Date', 'Extras', 'Review'];

function Stepper({ label, sub, value, set }) {
  return (
    <div className="stepper">
      <div><strong>{label}</strong><small>{sub}</small></div>
      <div className="stepper-ctrl">
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= 0} onClick={() => set(value - 1)}>−</button>
        <input
          type="number" inputMode="numeric" min="0" max="9" aria-label={label}
          value={value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => set(Math.max(0, Math.min(9, Math.floor(+e.target.value) || 0)))}
        />
        <button type="button" aria-label={`More ${label}`} disabled={value >= 9} onClick={() => set(value + 1)}>+</button>
      </div>
    </div>
  );
}

export default function TicketsPage({ addToCart }) {
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [days, setDays] = useState(1);
  const [month, setMonth] = useState(0);
  const [startDate, setStartDate] = useState(null);
  const [hopper, setHopper] = useState(false);
  const [ll, setLl] = useState(false);

  const q = useMemo(
    () => (startDate ? quote({ startDate, days, adults, kids, hopper, lightningLane: ll }) : null),
    [startDate, days, adults, kids, hopper, ll],
  );
  const range = useMemo(() => new Set(startDate ? datesFrom(startDate, days) : []), [startDate, days]);

  const grid = useMemo(() => {
    const first = new Date(2027, month, 1);
    const cells = Array(first.getDay()).fill(null);
    for (let d = new Date(first); d.getMonth() === month; d.setDate(d.getDate() + 1)) cells.push(CALENDAR[toKey(d)]);
    return cells;
  }, [month]);
  const monthSeasons = useMemo(() => [...new Set(grid.filter(Boolean).map((c) => c.season))], [grid]);

  const progress = !startDate ? 2 : q && !q.error ? 4 : 3;

  return (
    <section className="tickets">
      <div className="tickets-banner">
        <div className="stars" aria-hidden="true" />
        <h1>Theme Park Tickets</h1>
        <p>Build your adventure in a few easy steps.</p>
        <ol className="progress">
          {PROGRESS.map((p, i) => (
            <li key={p} className={i < progress ? 'done' : i === progress ? 'current' : ''}>
              <span>{i < progress ? '✓' : i + 1}</span>{p}
            </li>
          ))}
        </ol>
      </div>

      <div className="tickets-layout">
        <div className="tickets-steps">
          <div className="step">
            <h2><span className="num">1</span> Who's coming along?</h2>
            <Stepper label="Adults" sub="Ages 10+" value={adults} set={setAdults} />
            <Stepper label="Children" sub="Ages 3–9 · under 3 free" value={kids} set={setKids} />
          </div>

          <div className="step">
            <h2><span className="num">2</span> How many days of magic?</h2>
            <div className="day-cards">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} className={days === n ? 'day-card on' : 'day-card'} onClick={() => setDays(n)} aria-pressed={days === n}>
                  <span className="big">{n}</span>
                  <span>Day{n > 1 ? 's' : ''}</span>
                  <small>{n === 1 ? 'from $104' : `$${MULTI_DAY_PRICES[n]}`}</small>
                  {n === 3 && <em className="badge">Popular</em>}
                </button>
              ))}
            </div>
          </div>

          <div className="step">
            <h2><span className="num">3</span> Pick your start date</h2>
            <p className="hint">1-day prices change by date. Multi-day tickets cost the same on any date.</p>
            <div className="month-nav">
              <button type="button" aria-label="Previous month" disabled={month === 0} onClick={() => setMonth(month - 1)}>‹</button>
              <strong aria-live="polite">{MONTHS[month]} 2027</strong>
              <button type="button" aria-label="Next month" disabled={month === 11} onClick={() => setMonth(month + 1)}>›</button>
            </div>
            <div className="season-tags">
              {monthSeasons.map((x) => <span key={x}>{x}</span>)}
            </div>
            <div className="cal">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="cal-head">{d}</div>)}
              {grid.map((c, i) => (c ? (
                <button
                  key={c.date}
                  disabled={c.soldOut}
                  className={`cal-day tier-${c.tier} ${startDate === c.date ? 'sel' : range.has(c.date) ? 'in-range' : ''}`}
                  onClick={() => setStartDate(c.date)}
                  title={`${c.season}${c.holiday ? ' · holiday' : ''}`}
                  aria-label={`${formatDate(c.date)}, ${c.season}, ${c.soldOut ? 'sold out' : `tier ${c.tier}, $${c.adultPrice}`}`}
                >
                  <span>{+c.date.slice(-2)}{c.holiday && <i className="holiday-dot" aria-hidden="true" />}</span>
                  <small>{c.soldOut ? 'Sold out' : days === 1 ? `$${c.adultPrice}` : ''}</small>
                </button>
              ) : <div key={`e${i}`} />))}
            </div>
            <div className="legend">
              {Object.entries(TIER_PRICES).map(([t, p]) => (
                <span key={t}><i className={`sw tier-${t}`} />${p}</span>
              ))}
              <span><i className="sw soldout" />Sold out</span>
              <span><i className="holiday-dot" />Holiday</span>
            </div>
          </div>

          <div className="step">
            <h2><span className="num">4</span> Sprinkle in some extras</h2>
            <label className={`addon ${hopper ? 'on' : ''}`}>
              <input type="checkbox" checked={hopper} onChange={(e) => setHopper(e.target.checked)} />
              <span className="addon-icon" aria-hidden="true">🎠</span>
              <span><strong>Park Hopper</strong><small>Visit both parks the same day (after 11 a.m.)</small></span>
            </label>
            <label className={`addon ${ll ? 'on' : ''}`}>
              <input type="checkbox" checked={ll} onChange={(e) => setLl(e.target.checked)} />
              <span className="addon-icon" aria-hidden="true">⚡</span>
              <span><strong>Lightning Lane Multi Pass</strong><small>Shorter lines on select rides · $35 per person per day</small></span>
            </label>
          </div>
        </div>

        <aside className="step summary">
          <h2>Your adventure</h2>
          <div className="summary-meta">
            <span>👥 {adults} adult{adults !== 1 ? 's' : ''}{kids ? `, ${kids} child${kids !== 1 ? 'ren' : ''}` : ''}</span>
            <span>🗓️ {days}-day ticket</span>
          </div>
          {!startDate && <p className="hint">Pick a start date to see your price.</p>}
          {q?.error && <p className="error">{q.error}</p>}
          {q && !q.error && (
            <>
              <p className="summary-dates">{formatDate(q.dates[0])}{q.days > 1 ? ` – ${formatDate(q.dates[q.days - 1])}` : ''}</p>
              <p className="summary-season">{CALENDAR[q.dates[0]].season}{q.days === 1 && CALENDAR[q.dates[0]].tier >= 5 ? ' · peak pricing' : q.days === 1 && CALENDAR[q.dates[0]].tier <= 1 ? ' · great value day' : ''}</p>
              {q.lines.map((l) => <div key={l.label} className="line small"><span>{l.qty} × {l.label}</span><span>${l.qty * l.each}</span></div>)}
              <div className="line total"><span>Total</span><span>${q.total}</span></div>
              <button className="btn gold wide" disabled={adults + kids === 0} onClick={() => addToCart(q)}>Add to cart ✨</button>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
