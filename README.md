# DataNaija AI 🇳🇬

> Your sales data. Finally understood.

DataNaija turns raw Excel or CSV sales files into full business intelligence 
reports in under 60 seconds — written in plain language, powered by AI, 
built specifically for Nigerian FMCG distributors and retailers.

---

## Who It's For

- **FMCG Distributors** managing multiple routes and customers
- **Supermarkets & Retailers** with 50–500 products
- **Wholesale Merchants** running on thin margins
- **Pharmacies & Specialty Shops** with high-stakes inventory

If your business makes between ₦2M and ₦100M a month and you're still 
running on gut feeling and WhatsApp voice notes — this is for you.

---

## What It Does

### 🧹 Automatic Data Cleaning
Before any analysis runs, DataNaija cleans your data through 4 passes:
- Removes duplicate rows
- Fills and flags missing values
- Fixes product/customer name typos using fuzzy matching
- Detects statistical outliers using IQR analysis

### 🤖 AI Analyst Report
A full 4–6 paragraph business memo written by Claude AI — covering revenue 
performance, your top product, your weakest product, your most valuable 
customer, and one specific action to take this week. No bullet points, 
no jargon. Just decisions.

### 🌍 5 Nigerian Languages
Generate reports in English, Nigerian Pidgin, Yorùbá, Igbo, or Hausa. 
Switch language and regenerate in seconds.

### 💬 Ask Your Data Anything
Live AI chat with full context of your business numbers. Ask plain questions, 
get specific answers with naira figures.

### 📈 Demand Forecasting
Next-period stock projections per product based on your actual sales trend. 
Know what to order before you run out.

### 🔔 Restock Alerts
Automatic flags for products trending up (stock up) or down (investigate). 
Followed by 4 specific recommended actions using your real product and 
customer names.

### 📲 WhatsApp Report Delivery
Send your full business report to WhatsApp in one tap. Share with your 
partner, accountant, or team instantly.

### 📂 Report History
Every analysis is saved. Go back to any previous report and compare 
performance over time.

### 🧹 Data Quality Score
Every report comes with a 0–100 quality score and a full audit log showing 
every issue found, corrected, or flagged in your data.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite |
| AI | Anthropic Claude (claude-sonnet-4) |
| File parsing | SheetJS (xlsx) |
| Hosting | Netlify (free tier) |
| API proxy | Netlify Serverless Functions |
| Storage | Browser-based session storage |

---

## Getting Started (Local Development)

### Prerequisites
- Node.js 18+ installed
- Anthropic API key from console.anthropic.com
- Netlify CLI (optional, for local function testing)

### Setup

```bash
# Clone the repo
git clone https://github.com/YOURUSERNAME/datanaija.git
cd datanaija

# Install dependencies
npm install

# Create environment file
echo "ANTHROPIC_API_KEY=sk-ant-your-key-here" > .env

# Run locally with Netlify CLI (recommended — runs the AI proxy too)
netlify dev

# Or run frontend only (AI features won't work without the proxy)
npm run dev
```

Open http://localhost:8888 in your browser.

---

## Deployment

This project is configured for one-click deployment on Netlify.

1. Push this repo to GitHub
2. Connect the repo on app.netlify.com
3. Add `ANTHROPIC_API_KEY` in Site Settings → Environment Variables
4. Deploy — your app is live at `yourname.netlify.app`

Full step-by-step instructions are in `DEPLOYMENT_GUIDE.md`.

---

## Project Structure
datanaija/
├── src/
│   ├── App.jsx          # Entire application (landing, auth, dashboard, AI)
│   └── main.jsx         # React entry point
├── netlify/
│   └── functions/
│       └── claude.js    # Serverless API proxy (keeps API key server-side)
├── index.html           # HTML shell
├── package.json         # Dependencies and scripts
├── vite.config.js       # Build configuration
├── netlify.toml         # Netlify routing and build config
└── DEPLOYMENT_GUIDE.md  # Full hosting instructions

---

## Plans

| Plan | Price | Analyses | Languages | WhatsApp |
|------|-------|----------|-----------|----------|
| Guest | Free | 3 total | English only | ✗ |
| Free Account | ₦0 | 10/month | All 5 | ✗ |
| Growth | ₦9,900/mo | Unlimited | All 5 | ✓ |

---

## License

MIT — free to use, modify, and distribute.

---

Built with ❤️ for Nigerian businesses.
