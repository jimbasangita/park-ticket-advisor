# Park Ticket Advisor – AI Agent Prototype

Park Ticket Advisor is an academic project that explores how an AI agent can make theme park ticket shopping easier. Inspired by Disneyland Resort ticket options, it helps customers compare tickets, explore pricing, get recommendations, and build a cart through a conversational interface.

**Project status:** Academic prototype  
**Data:** Simulated ticket, pricing, and availability data  
**Disclaimer:** Not affiliated with or endorsed by Disney. No real tickets are sold or purchased.

## Features

- **AI ticket advisor:** Recommends ticket options based on party size, travel dates, budget, and preferences.
- **Tool calling:** Uses structured tools to check availability, retrieve prices, and manage the cart.
- **Dynamic pricing:** Uses demand tiers, seasons, weekends, and holidays to estimate date-based prices.
- **Ticket management:** Demonstrates ticket lookup, linking, reservations, and Lightning Lane add-ons.
- **Human support:** Escalates refund requests and large-group inquiries.
- **Two agent modes:** A rule-based demo mode and an optional Claude-powered mode.

## Tech Stack

- React, Vite, JavaScript
- Anthropic Claude API with tool use
- REST API calls and structured tool execution
- JavaScript-based mock datasets

## Run Locally

**Requirements:** Node.js 18+ and npm.

1. Clone the repository.
2. Open the project folder in your terminal.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the local URL shown in your terminal (usually `http://localhost:5173`).

## Agent Modes

**Demo Mode (default)**

- Works without an API key.
- Uses a rule-based agent to guide ticket selection.
- Uses the same application tools as Claude mode.

**Claude Mode (optional)**

Uses Anthropic Claude to interpret customer requests and decide which tools to call.

To enable it locally, create a `.env` file in the project root:

```env
VITE_ANTHROPIC_API_KEY=your-key-here
```

Restart the development server after adding the key.

**Security note:** Vite exposes `VITE_` environment variables in browser-side code. Claude mode is intended for local academic demonstrations only. Never deploy this frontend with a real API key. A production version should handle API requests through a secure backend.

## A/B Test - Agent ON/OFF Comparison

The application includes an Agent ON/OFF switch to compare two shopping experiences:

- **Agent OFF:** Customers browse and select tickets without the AI advisor.
- **Agent ON:** Customers can use the conversational ticket advisor.

The cart page tracks session-level metrics, including time to first add-to-cart and number of clicks. These metrics support a prototype comparison but do not establish statistically significant results.

## Try These Demo Scenarios

| Customer request | What to explore |
|---|---|
| `2 adults, 2 kids, March 4-5, $1500` | Ticket recommendations and Park Hopper |
| `2 adults, Feb 14, 1 day, $500` | Sold-out dates and alternatives |
| `2 adults, 1 kid, July 12-14, $1300` | Multi-day summer trip |
| `I need a refund` | Human support escalation |
| `Group of 12` | Group sales escalation |

## Project Structure

| File / folder | Purpose |
|---|---|
| `src/data/prices.js` | Mock pricing, demand tiers, and calendar logic |
| `src/data/tickets.js` | Mock tickets, linking, and reservation logic |
| `src/agent/tools.js` | Tools available to the agent |
| `src/agent/demoAgent.js` | Rule-based agent |
| `src/agent/claudeAgent.js` | Claude integration and tool-use logic |
| `src/components/` | Website pages and agent interface |

## Data and Pricing Notes

The project uses simulated ticket records, sellers, availability, and reservations.

Some pricing inputs are based on Disneyland Resort published prices referenced during development. Other values—including child discounts, multi-day Park Hopper pricing, demand tiers, and sold-out dates—are estimates created for this prototype.

The 2027 pricing model assigns each date a demand tier from 0 (lowest) to 6 (highest), based on:

- Day of the week
- Seasonal demand and school breaks
- Selected holidays
- Simulated sold-out dates

The pricing and calendar logic is maintained in `src/data/prices.js`.

## Limitations

This is a class prototype, not a production ticketing platform. It does not connect to Disney's live inventory, pricing, or booking systems. All ticket transactions and availability are simulated.