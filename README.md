# Park Ticket Advisor – Class Prototype

A mock theme park ticket website (modeled on Disneyland Resort ticket options) with an AI agent that helps customers pick tickets and fills the cart for them.
Not affiliated with Disney. Mock data, no real purchases.

## Run it

1. Install Node.js (version 18 or newer).
2. In this folder, run:
   ```
   npm install
   npm run dev
   ```
3. Open the link it prints (usually http://localhost:5173).

## Two agent modes

- **Demo mode (default, no setup):** a rule-based agent asks questions in order and calls the same tools. Best for a reliable class demo.
- **Claude mode (real AI):** create a file named `.env` in this folder with:
  ```
  VITE_ANTHROPIC_API_KEY=your-key-here
  ```
  Restart `npm run dev`. Claude now decides which tools to call. Only use this on your own computer. Never publish a site with your key in it.

## A/B test

Use the **Agent ON / OFF** switch in the header.
- OFF = Group A (control): the customer uses the Tickets page alone.
- ON = Group B (treatment): the Ticket Advisor is available.
The Cart page shows time to first add-to-cart and clicks for that session.

## Files

- `src/data/prices.js`: mock prices and calendar (tiers, multi-day, add-ons)
- `src/agent/tools.js`: the agent's tools: get_prices, check_availability, recommend_bundle, build_cart, escalate_to_human
- `src/agent/demoAgent.js`: demo agent (no API key)
- `src/agent/claudeAgent.js`: Claude agent (tool-use loop)
- `src/components/`: website pages and the agent chat panel

## Demo scripts to try

1. `2 adults, 2 kids, March 4-5, $1500` → then `both parks`
2. `2 adults, Feb 14, 1 day, $500` → sold out, agent asks for another date
5. `2 adults, 1 kid, July 12-14, $1300` → summer trip
3. `I need a refund` → agent hands off to a person
4. `group of 12` → handed to group sales

## Data notes

Adult 1-day tier prices ($104–$224), multi-day prices ($335–$520), Park Hopper starting price ($75) and Lightning Lane Multi Pass ($35 pre-arrival) are based on published Disneyland Resort prices after the Oct 2026 increase.
Kids' prices, multi-day Park Hopper prices, date tiers and sold-out dates are estimates for the demo.

### Dynamic pricing model (Jan 1 – Dec 31, 2027)

Each date's tier (0 = quiet, 6 = peak) is set like a demand forecast in `src/data/prices.js`:

1. **Day of week:** Tue/Wed lowest, Saturday highest.
2. **Season boost:** school breaks (winter, Presidents' Day week, spring break/Easter), graduation season (late May – early June), summer vacation, and Thanksgiving/Christmas raise demand. Back-to-school (late Aug – Sept) and early November are quiet.
3. **Holiday minimums:** New Year's, Valentine's, Easter, Memorial Day, July 4th, Halloween, Thanksgiving and Christmas never drop below a set tier.
4. **Sold-out dates:** a few peak days (for example July 4, Christmas, New Year's Eve).

Edit `SEASONS`, `HOLIDAY_MIN_TIER` or `SOLD_OUT` to change the calendar. Every page and the agent update automatically.
