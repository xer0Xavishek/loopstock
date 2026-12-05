# Loopstock

> **Every unit gets a second loop.**  
> Closed-loop inventory and expiry-waste reduction OS for small non-consumable FMCG retailers — supporting **UN SDG Target 12.5** (*Substantially reduce waste generation through prevention, reduction, recycling and reuse*).

In Bangladesh's neighborhood shops (*mudi dokans*) and mini-supershops, consumers hesitate to purchase near-expiry food items even at a discount—yet readily buy discounted **non-consumable essentials** (shampoo, dishwashing liquid, soap, detergent, wet wipes, mosquito spray, batteries) that retain full utility. Loopstock turns the broken one-way retail cycle (`Buy → Sell wrong batch → Write off expired stock`) into one self-correcting loop (`Count → Forecast → Reorder → Sell FEFO → Rescue → Learn`).

---

## Quick Start

### Prerequisites
- Node.js 20+ and npm 10+

### Setup & Local Development
```bash
npm install
npm run dev
```

### Run Tests & Strict Typecheck
```bash
npm test            # Runs Vitest suite across inventory math & simulation
npx tsc --noEmit    # Strict TypeScript check (noUnusedLocals, noUnusedParameters)
npm run build       # Production Vite bundle check
```

### Deploy to Vercel
`vercel.json` is pre-configured with an SPA fallback rewrite (`/(.*) -> /index.html`) so deep links (`/dashboard`, `/inventory`, `/reorder`, `/rescue`, `/impact`) resolve cleanly.

```bash
npx vercel --prod
```
Or connect the GitHub repository directly in Vercel with:
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

---

## Inventory & Rescue Formulas (`src/lib/inventory.ts`)

All inventory, FEFO, replenishment, rescue, and impact calculations run as pure, deterministic TypeScript functions with zero React imports and zero `Math.random()` calls:

1. **Demand Statistics (30-Day Rolling History)**
   - `avgDemand(sales)` = arithmetic mean $\bar{d} = \frac{1}{n}\sum_{i=1}^{n} d_i$
   - `stdDemand(sales)` = sample standard deviation $\sigma = \sqrt{\frac{1}{n-1}\sum_{i=1}^{n} (d_i - \bar{d})^2}$ (`0` when $n \le 1$)

2. **Safety Stock & Reorder Point**
   - Service-level $z$-scores: `90% → 1.28`, `95% → 1.65`, `99% → 2.33`
   - `safetyStock` $= z \cdot \sigma \cdot \sqrt{L}$ where $L$ is effective supplier lead time (days)
   - `reorderPoint` $= \bar{d} \cdot L + \text{safetyStock}$

3. **Order-Up-To Replenishment (`reviewPeriod = 7` days)**
   - `orderQty` $= \max(0, \lceil \text{reorderPoint} + \bar{d} \cdot 7 - \text{onHand} - \text{onOrder} \rceil)$
   - `daysOfCover` $= \text{onHand} / \bar{d}$ (`Infinity` when $\bar{d} = 0$ and $\text{onHand} > 0$)

4. **FEFO Sorting & Expiry Risk (`0–100`)**
   - `sortFEFO(batches)`: earliest `expiryDate` ascending; ties broken by larger `qty` descending, then `batchId`.
   - `expiryRisk(batch, avgDemand, currentDate)`:
     - **Red (`70–100`)**: `daysLeft <= 2` or projected sell-through (`qty / avgDemand`) exceeds `daysLeft` (unsellable before expiry)
     - **Amber (`35–69`)**: `3–7` days left and sellable before expiry
     - **Green (`0–34`)**: `8+` days left and sellable before expiry

5. **Rescue Recommendation Engine (`suggestRescue`)**
   - Sellable before expiry → `none`
   - `daysLeft <= 1` → `donate` (`৳0` direct revenue, full weight routed to NGO / CSR hygiene drives)
   - `surplusQty <= 6` units → `bundle` (`15%` value bundle discount)
   - Otherwise → `markdown`: `50%` (`daysLeft = 2`), `30%` (`daysLeft = 3–4`), `20%` (`daysLeft >= 5`)

6. **SDG 12.5 Impact Accounting (`calculateImpact`)**
   - `kgSaved` $= \text{units} \times \text{unitWeightKg}$
   - `moneyRecovered` $= \text{units} \times \text{unitPrice} \times (1 - \text{markdownPct})$ for `markdown` / `bundle`, and `0` for `donate`
   - `co2eAvoidedKg` $= \text{kgSaved} \times 2.5$ (packaged FMCG embodied packaging & material disposal benchmark)

---

## Scalable Architecture & Aethermind 2026 Compliance

- **Round 1 Static Frontend Exemption (Rulebook §§3.2, 5.3):** Prior to December 11, 2026 at 12:00 PM, this repository contains **only** the client-side frontend prototype, deterministic TypeScript logic, and documentation — zero backend servers, databases, or external AI APIs.
- **Scalable Domain Boundaries for Round 3:**
  - `src/lib/inventory.ts` & `src/lib/simulation.ts` are framework-agnostic isomorphic TypeScript modules ready to share across web, mobile, and serverless workers.
  - `src/context/LoopstockContext.tsx` isolates state hydration (`mock.json`) behind a single reducer boundary, enabling clean drop-in persistence (PostgreSQL/Supabase) and demand-forecasting AI pipelines during the Round 3 build window.

---

## AI Tools & Open-Source Disclosure

In accordance with **Aethermind 2026 Official Rulebook Section 7.2**, the following tools and libraries were used in building this prototype:

### AI Assistance
- **Antigravity (Google Deepmind AI Coding Assistant / Gemini 4 Hydrogen):** Used for architectural planning, TypeScript component scaffolding, deterministic seed data generation, and Vitest test authoring. All inventory formulas, state transitions, and compliance constraints were reviewed and verified via automated tests and browser checks.

### Open-Source Libraries & Fonts
- **React (`19.x`)** & **React DOM** — UI rendering (MIT)
- **Vite (`8.x`)** & **`@vitejs/plugin-react`** — Build tooling (MIT)
- **TypeScript (`7.x`)** — Strict static typing (Apache-2.0)
- **Tailwind CSS (`4.x`)** & **`@tailwindcss/vite`** — Utility styling (MIT)
- **React Router DOM (`7.x`)** — Client-side routing (MIT)
- **Recharts (`3.x`)** — Category balance and monthly impact charts (MIT)
- **Lucide React** — Linear iconography (ISC)
- **Vitest (`5.x`)** — Unit and simulation testing (MIT)
- **Google Fonts (`Fraunces` & `Inter`)** — Display and tabular UI typography (SIL Open Font License)

---

## License

Licensed under the [MIT License](./LICENSE).
