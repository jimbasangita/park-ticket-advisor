import React, { useCallback, useRef, useState } from 'react';
import Home from './components/Home.jsx';
import TicketsPage from './components/TicketsPage.jsx';
import CartPage from './components/CartPage.jsx';
import AgentPanel from './components/AgentPanel.jsx';

export default function App() {
  const [page, setPage] = useState('home');
  const [agentOn, setAgentOn] = useState(true);
  const [agentOpen, setAgentOpen] = useState(false);
  const [chatStarted, setChatStarted] = useState(false);
  const [pending, setPending] = useState(null);
  const [cart, setCart] = useState([]);
  const [toast, setToast] = useState(null);
  const [metrics, setMetrics] = useState({ clicks: 0, startedAt: null, timeToCart: null, addedBy: null });
  const clicks = useRef(0);

  // A/B test metrics: count clicks and time from first shopping action to cart
  const startTimer = () => setMetrics((m) => (m.startedAt ? m : { ...m, startedAt: Date.now() }));
  const onAnyClick = () => { clicks.current += 1; };

  const addToCart = (bundle, by = 'customer') => {
    setCart((c) => [...c, { ...bundle, id: Date.now() + Math.random() }]);
    setMetrics((m) => ({
      ...m,
      clicks: clicks.current,
      timeToCart: m.timeToCart ?? (m.startedAt ? Math.round((Date.now() - m.startedAt) / 1000) : null),
      addedBy: m.addedBy ?? by,
    }));
    setToast(by === 'agent' ? 'The Ticket Advisor added tickets to your cart.' : 'Added to cart.');
    setTimeout(() => setToast(null), 3500);
  };

  const escalate = (reason) => {
    setToast(`Support request created: ${reason}. A team member will reach out.`);
    setTimeout(() => setToast(null), 5000);
  };

  const notify = (text) => {
    setToast(text);
    setTimeout(() => setToast(null), 5000);
  };

  // Open the chat dialog, optionally sending a message typed on the home page
  const openChat = (text) => {
    startTimer();
    setChatStarted(true);
    setAgentOpen(true);
    if (text) setPending({ text, id: Date.now() });
  };
  const closeChat = useCallback(() => setAgentOpen(false), []);

  const go = (p) => { if (p === 'tickets') startTimer(); setPage(p); window.scrollTo(0, 0); };
  const itemCount = cart.reduce((n, b) => n + (b.addOn ? b.guests : b.adults + b.kids), 0);

  return (
    <div className="app" onClickCapture={onAnyClick}>
      <div className="disclaimer">Class prototype modeled on Disneyland Resort ticket options. Not affiliated with Disney. Mock data, no real purchases.</div>
      <header className="header">
        <button className="brand" onClick={() => go('home')}>
          <span className="brand-mark" aria-hidden="true">✦</span>
          <span>Starlight Park Tickets <small>Demo</small></span>
        </button>
        <nav className="nav">
          <button className={page === 'tickets' ? 'active' : ''} onClick={() => go('tickets')}>Tickets</button>
          <button className={page === 'cart' ? 'active' : ''} onClick={() => go('cart')}>Cart ({itemCount})</button>
          <label className="switch">
            <input type="checkbox" checked={agentOn} onChange={(e) => { setAgentOn(e.target.checked); setAgentOpen(false); setChatStarted(false); setPending(null); }} />
            <span>Agent {agentOn ? 'ON (Group B)' : 'OFF (Group A)'}</span>
          </label>
        </nav>
      </header>

      <main>
        {page === 'home' && <Home go={go} agentOn={agentOn} ask={openChat} />}
        {page === 'tickets' && <TicketsPage addToCart={addToCart} />}
        {page === 'cart' && <CartPage cart={cart} setCart={setCart} metrics={metrics} agentOn={agentOn} go={go} />}
      </main>

      {agentOn && !agentOpen && (page !== 'home' || chatStarted) && (
        <button className="agent-fab" onClick={() => openChat()}>
          <span aria-hidden="true">✨</span> {chatStarted ? 'Continue chat' : 'Ask the Ticket Advisor'}
        </button>
      )}
      {agentOn && chatStarted && (
        <AgentPanel
          open={agentOpen}
          pending={pending}
          onClose={closeChat}
          ctx={{ addToCart: (b) => addToCart(b, 'agent'), escalate, notify }}
          goToCart={() => { setAgentOpen(false); go('cart'); }}
        />
      )}

      {toast && <div className="toast" role="status"><span className="toast-spark" aria-hidden="true">✨</span>{toast}</div>}
    </div>
  );
}
