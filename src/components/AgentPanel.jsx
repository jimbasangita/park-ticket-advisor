import React, { useEffect, useId, useRef, useState } from 'react';
import { runDemoTurn, DEMO_START } from '../agent/demoAgent.js';
import { runClaudeTurn } from '../agent/claudeAgent.js';

const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY;
const GREETING = "Hi! I'm the Ticket Advisor. Tell me about your trip (who's going, when, and your budget) and I'll find the best tickets.";

// Claude-style prompt box, used on the home page and inside the chat dialog
export function Composer({ onSubmit, disabled, placeholder, autoFocus, big }) {
  const [text, setText] = useState('');
  const ref = useRef(null);
  const id = useId();
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);

  const submit = () => {
    if (!text.trim() || disabled) return;
    onSubmit(text.trim());
    setText('');
  };

  return (
    <form className={`composer${big ? ' big' : ''}`} onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <label htmlFor={id} className="sr-only">Message the Ticket Advisor</label>
      <textarea
        id={id}
        ref={ref}
        rows={big ? 2 : 1}
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
      />
      <button className="send" aria-label="Send" disabled={disabled || !text.trim()}>↑</button>
    </form>
  );
}

// Centered chat dialog. Stays mounted while hidden so the conversation is kept.
export default function AgentPanel({ open, onClose, ctx, goToCart, pending }) {
  const [items, setItems] = useState([{ kind: 'msg', id: 'greeting', role: 'agent', text: GREETING }]);
  const [busy, setBusy] = useState(false);
  const demoState = useRef({ ...DEMO_START });
  const claudeHistory = useRef([]);
  const handled = useRef(null);
  const endRef = useRef(null);
  const mode = API_KEY ? 'Claude' : 'Demo (no API key)';

  useEffect(() => { if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [items, busy, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const add = (item) => setItems((s) => [...s, { id: `${Date.now()}-${Math.random()}`, ...item }]);

  // Tool calls appear inline in the conversation as "steps"
  const onStep = ({ id, label, status }) => {
    if (id) { setItems((s) => s.map((x) => (x.id === id ? { ...x, status } : x))); return id; }
    const newId = `${Date.now()}-${Math.random()}`;
    setItems((s) => [...s, { kind: 'step', id: newId, label, status }]);
    return newId;
  };

  const send = async (text) => {
    if (!text.trim() || busy) return;
    add({ kind: 'msg', role: 'user', text });
    setBusy(true);
    try {
      if (API_KEY) {
        const out = await runClaudeTurn({ apiKey: API_KEY, history: claudeHistory.current, userText: text, ctx, onStep });
        claudeHistory.current = out.history;
        add({ kind: 'msg', role: 'agent', text: out.reply });
      } else {
        const out = await runDemoTurn({ state: demoState.current, userText: text, ctx, onStep });
        demoState.current = out.state;
        add({ kind: 'msg', role: 'agent', text: out.reply, buttons: out.buttons });
      }
    } catch (e) {
      add({ kind: 'msg', role: 'agent', text: `Something went wrong (${e.message}). You can still buy tickets on the Tickets page, or ask for a person.` });
    }
    setBusy(false);
  };

  // A message typed into the home-page prompt box
  useEffect(() => {
    if (pending && pending.id !== handled.current) {
      handled.current = pending.id;
      send(pending.text);
    }
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = items[items.length - 1];

  return (
    <div className="chat-overlay" hidden={!open} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="chat" role="dialog" aria-modal="true" aria-label="Ticket Advisor chat">
        <header className="chat-head">
          <div className="agent-id">
            <span className="agent-avatar" aria-hidden="true">✨</span>
            <div>
              <strong>Ticket Advisor</strong>
              <small>AI agent · {mode}</small>
            </div>
          </div>
          <div className="chat-head-actions">
            <button className="chip-btn" onClick={() => send('I want to talk to a real person')}>Talk to a person</button>
            <button className="chip-btn" onClick={goToCart}>View cart</button>
            <button className="icon" aria-label="Close chat" onClick={onClose}>×</button>
          </div>
        </header>

        <div className="chat-body">
          <div className="chat-col">
            {items.map((it) => (it.kind === 'step' ? (
              <div key={it.id} className={`tool-step ${it.status}`}>
                <span className="dot" aria-hidden="true" />
                <code>{it.label}</code>
              </div>
            ) : (
              <div key={it.id} className={`msg ${it.role}`}>
                {it.role === 'agent' && <span className="msg-avatar" aria-hidden="true">✨</span>}
                <div>
                  <div className="bubble">{it.text}</div>
                  {it.buttons && it === last && !busy && (
                    <div className="quick">
                      {it.buttons.map((b) => <button key={b} className="pill" onClick={() => send(b)}>{b}</button>)}
                    </div>
                  )}
                </div>
              </div>
            )))}
            {busy && (
              <div className="msg agent">
                <span className="msg-avatar" aria-hidden="true">✨</span>
                <div className="bubble typing" aria-label="Thinking"><i /><i /><i /></div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>

        <footer className="chat-foot">
          <Composer onSubmit={send} disabled={busy} autoFocus={open} placeholder="Reply to the Ticket Advisor…" />
          <p className="chat-note">The advisor can add tickets to your cart. You always review and pay yourself.</p>
        </footer>
      </section>
    </div>
  );
}
