import React from 'react';
import { Composer } from './AgentPanel.jsx';

const SUGGESTIONS = [
  { label: '👨‍👩‍👧‍👦 Family of 4, March 4–5', text: '2 adults, 2 kids, March 4-5, $1500' },
  { label: '💕 Valentine\'s day for two', text: '2 adults, Feb 14, 1 day, $500' },
  { label: '☀️ Summer trip in July', text: '2 adults, 1 kid, July 12-14, $1300' },
  { label: '🎉 Group of 12', text: "We're a group of 12" },
  { label: '🎟️ Reserve a third-party ticket', text: 'I bought tickets from a third party and need to make a reservation' },
  { label: '↩️ I need a refund', text: 'I need a refund' },
];

// Original park skyline silhouette (Ferris wheel, carousel, coaster, towers)
export function Skyline() {
  const spokes = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return <line key={i} x1="980" y1="92" x2={980 + 62 * Math.cos(a)} y2={92 + 62 * Math.sin(a)} />;
  });
  return (
    <svg className="skyline" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g className="sky-far">
        <path d="M0 220 V170 Q120 140 240 165 T480 160 T720 168 T960 158 T1200 166 V220Z" />
      </g>
      <g className="sky-near">
        {/* coaster */}
        <path className="track" d="M20 200 C80 80 140 80 170 150 S240 60 300 120 S360 190 400 200" fill="none" />
        {/* towers */}
        <rect x="470" y="110" width="34" height="110" />
        <path d="M466 112 L487 50 L508 112Z" />
        <rect x="520" y="80" width="46" height="140" />
        <path d="M514 82 L543 10 L572 82Z" />
        <rect x="582" y="120" width="30" height="100" />
        <path d="M578 122 L597 70 L616 122Z" />
        <rect x="500" y="150" width="96" height="70" />
        <path d="M530 220 V185 a13 13 0 0 1 26 0 V220Z" className="door" />
        {/* carousel */}
        <path d="M690 150 L760 108 L830 150Z" />
        <rect x="700" y="150" width="120" height="70" />
        <circle cx="760" cy="104" r="5" />
        {/* ferris wheel */}
        <g className="wheel">
          <circle cx="980" cy="92" r="62" fill="none" />
          {spokes}
        </g>
        <path d="M960 220 L980 92 L1000 220" fill="none" className="legs" />
        <path d="M0 220 V200 H1200 V220Z" />
      </g>
    </svg>
  );
}

export default function Home({ go, agentOn, ask }) {
  return (
    <>
      <section className="hero">
        <div className="stars" aria-hidden="true" />
        <div className="stars stars-2" aria-hidden="true" />
        <span className="shooting-star" aria-hidden="true" />
        <div className="hero-inner">
          <p className="eyebrow">✦ Now selling all of 2027 ✦</p>
          <h1>Where your <em>magical</em> park days begin</h1>
          <p className="lead">Two parks, a sky full of wonder, and tickets for every kind of adventure. Tell the Ticket Advisor about your trip and it will find the perfect fit for your family.</p>
          {agentOn ? (
            <div className="hero-ask">
              <Composer big onSubmit={ask} placeholder="✨ Let's start planning your magical vacation! Tell me what you're looking for: who's coming, when, and your budget." />
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s.label} className="suggestion" onClick={() => ask(s.text)}>{s.label}</button>
                ))}
              </div>
              <p className="hero-or">or <button className="link light" onClick={() => go('tickets')}>browse tickets yourself →</button></p>
            </div>
          ) : (
            <div className="hero-actions">
              <button className="btn gold" onClick={() => go('tickets')}>Buy tickets</button>
            </div>
          )}
        </div>
        <Skyline />
      </section>

      <section className="offers">
        <h2 className="section-title">Find your perfect ticket</h2>
        <p className="section-sub">Every ticket is a key to the parks. Add a little extra magic along the way.</p>
        <div className="cards">
          <button className="card" onClick={() => go('tickets')}>
            <span className="card-icon" aria-hidden="true">🎟️</span>
            <h3>1-Day tickets</h3>
            <p>Perfect for a single day of adventure. Price changes by date.</p>
            <span className="from">From <strong>$104</strong></span>
          </button>
          <button className="card" onClick={() => go('tickets')}>
            <span className="card-icon" aria-hidden="true">🗓️</span>
            <h3>Multi-day tickets</h3>
            <p>2 to 5 days to see it all. Same price any date.</p>
            <span className="from">From <strong>$335</strong></span>
          </button>
          <button className="card" onClick={() => go('tickets')}>
            <span className="card-icon" aria-hidden="true">🎠</span>
            <h3>Park Hopper</h3>
            <p>Visit both parks the same day. Hop after 11 a.m.</p>
            <span className="from">Add from <strong>$75</strong></span>
          </button>
          <button className="card" onClick={() => go('tickets')}>
            <span className="card-icon" aria-hidden="true">⚡</span>
            <h3>Lightning Lane Multi Pass</h3>
            <p>Spend less time in line on select rides.</p>
            <span className="from"><strong>$35</strong> per person, per day</span>
          </button>
        </div>
      </section>
    </>
  );
}
