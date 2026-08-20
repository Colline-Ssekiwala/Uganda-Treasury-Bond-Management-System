# Uganda-Treasury-Bond-Management-System

A sophisticated, full-stack portfolio management platform designed specifically for tracking Bank of Uganda (BOU) Government Treasury Bonds. This solution allows retail and institutional investors to monitor bond holdings, estimate biannual coupon distributions, account for local Withholding Tax (WHT) rates, and track approaching maturities through an elegant data dashboard.

---

## 🌟 Core Features

- **Comprehensive Portfolio Tracking**  
  Add, edit, and manage multiple Ugandan Government Treasury Bonds (including 15, 20Y, and 25Y notes). Instantly calculate purchase premiums, discounts, and weighted average coupon rates.
  
- **Dynamic Ugandan Tax Logic**  
  Accurately adheres to the official Ugandan tax policy for government debt:
  - **10% Withholding Tax** automatically applied to securities with a maturity tenure of 10 years and above.
  - **20% Withholding Tax** automatically applied to securities with a maturity tenure of less than 10 years.

- **Proactive Redemption Warning System**  
  Maturity dates undergo live evaluation and are visually highlighted with highly visible, high-contrast warning elements starting exactly **6 months (182.5 days)** preceding their final redemption date.

- **Automated Biannual Cash Flow Schedule**  
  Generates detailed payment tables mapping coupon dates throughout the lifespan of each bond. It separates gross profits, net compounding figures, and final principal redemptions.

- **Portfolio Visualizations**  
  Utilizes rich charts to plot upcoming coupon cash flows over time, enabling investors to plan their capital re-investment cycles.

- **Robust Full-Stack Sync**  
  Fully backed by Express and Firebase Firestore for persistent data storage and secure user authentication across multiple devices.

---

## 🛠️ Technical Architecture

- **Frontend Core**: React 19, TypeScript, and Vite.
- **Styling & Animation**: Tailwind CSS for high-fidelity responsive layouts, paired with Framer Motion (`motion`) for fluid transitions.
- **Charts & Lucide Icons**: Powered by `recharts` for visual cash flow forecasting and `lucide-react` for responsive control indicators.
- **Backend Server**: Single-file Express utility hosted on Node.js using `tsx` for high-speed local dev processing.
- **Database / Sync**: Firebase Web SDK integration providing offline caching and real-time Firestore persistence.
- **Production Bundler**: `esbuild` for compiling TypeScript server entry points into single, high-performance CommonJS modules (`dist/server.cjs`).

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18.x or above matching modern standard runtime layers)
- [npm](https://www.npmjs.com/) (v9.x or above)

### Local Development Setup

1. **Clone the Repository**
   ```bash
   git clone <your-repository-url>
   cd ugandan-bond-tracker
   ```

2. **Configure Environment Variables**  
   Create a local `.env` file at the root of your directory by copying the blueprint provided in `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Add your Firebase credentials or backend API secrets inside `.env`. *Note: The application is configured to run securely by verifying and caching all API key transactions purely on the server-side.*

3. **Install Dependencies**
   ```bash
   npm install
   ```

4. **Launch the Development Server**
   ```bash
   npm run dev
   ```
   The development server will mount locally on port `3000`. You can test, add new bonds, and check user authentication seamlessly.

---

## 📦 Production Builds & Deployment

This project uses a tailored build pipeline ensuring the front-end distribution and back-end express runtime run seamlessly together.

### Build and Package

To compile both the front-end SPA and the back-end Node server, run:
```bash
npm run build
```
This script executes two primary operations:
- `vite build`: Compiles and bundles all React TSX components into static production assets in the `dist` directory.
- `esbuild server.ts`: Bundles the Express server files, dependencies, and path configurations into a unified production distribution file (`dist/server.cjs`).

### Run in Production

Once the build successfully completes, launch the production-ready microservice on port `3000` via:
```bash
npm start
```

---

## 🔒 Security Posture & API Safety

- **No Shared Secrets**: Sensitive keys, authentication strings, and database credentials are kept purely inside the root `.env` or system environment layers. They are never exposed to browser bundles or committed to version control.
- **Firestore Integrity**: Database access patterns are bound to validated users through custom user identity fields. Secure read/write security rules are enforced in `firestore.rules` to prevent unauthorized query modifications.
- **Production-Ready Builds**: Compiling the server file with `--packages=external` prevents third-party packages from bloating internal repositories, facilitating rapid CI/CD runs.
