import React, { useState } from 'react';
import { formatDate } from '../data/prices.js';

export default function CartPage({ cart, setCart, metrics, agentOn, go }) {
  const [done, setDone] = useState(false);
  const total = cart.reduce((s, b) => s + b.total, 0);

  if (done) {
    return (
      <section className="cart done">
        <div className="fireworks" aria-hidden="true"><i /><i /><i /></div>
        <h1>See you at the parks! ✨</h1>
        <p>Demo checkout complete. No payment was taken. In a real site, this is where the customer would pay.</p>
        <button className="btn" onClick={() => { setCart([]); setDone(false); go('home'); }}>Back to home</button>
      </section>
    );
  }

  return (
    <section className="cart">
      <h1>Your cart</h1>
      {!cart.length && (
        <div className="empty">
          <p>Your cart is empty, but the adventure is just beginning.</p>
          <button className="btn gold" onClick={() => go('tickets')}>Find tickets</button>
        </div>
      )}
      {cart.map((b) => (
        <div key={b.id} className="cart-item">
          <div>
            <strong>{b.name}{b.lightningLane ? ' + Lightning Lane' : ''}</strong>
            {b.addOn ? <p className="hint">{b.subtitle}</p> : <p className="hint">{formatDate(b.dates[0])}{b.days > 1 ? ` – ${formatDate(b.dates[b.days - 1])}` : ''} · {b.adults} adult{b.adults !== 1 ? 's' : ''}{b.kids ? `, ${b.kids} child${b.kids !== 1 ? 'ren' : ''}` : ''}</p>}
            {b.lines.map((l) => <div key={l.label} className="line small"><span>{l.qty} × {l.label}</span><span>${l.qty * l.each}</span></div>)}
          </div>
          <div className="cart-right">
            <strong>${b.total}</strong>
            <button className="link" onClick={() => setCart(cart.filter((x) => x.id !== b.id))}>Remove</button>
          </div>
        </div>
      ))}
      {!!cart.length && (
        <>
          <div className="line total"><span>Total</span><span>${total}</span></div>
          <button className="btn gold" onClick={() => setDone(true)}>Review &amp; pay (demo)</button>
        </>
      )}

      <div className="metrics">
        <h2>A/B test metrics (this session)</h2>
        <div className="line small"><span>Version</span><span>{agentOn ? 'B – with agent' : 'A – no agent'}</span></div>
        <div className="line small"><span>Time to first add-to-cart</span><span>{metrics.timeToCart != null ? `${metrics.timeToCart}s` : '—'}</span></div>
        <div className="line small"><span>Clicks before add-to-cart</span><span>{metrics.timeToCart != null ? metrics.clicks : '—'}</span></div>
        <div className="line small"><span>Added by</span><span>{metrics.addedBy ?? '—'}</span></div>
      </div>
    </section>
  );
}
