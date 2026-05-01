# DataNaija — Netlify Deployment Guide

Complete step-by-step instructions to host DataNaija live on Netlify for free.
Estimated time: 20–30 minutes.

---

## What You Need Before Starting

- A computer with internet access
- A free GitHub account → github.com
- A free Netlify account → netlify.com
- An Anthropic API key → console.anthropic.com
- Node.js installed → nodejs.org (download the LTS version)

---

## STEP 1 — Get Your Anthropic API Key

1. Go to console.anthropic.com and sign in (or create an account).
2. Click "API Keys" in the left sidebar.
3. Click "Create Key", give it a name like "datanaija-prod".
4. Copy the key — it starts with sk-ant-...
5. Save it somewhere safe. You will only see it once.

Cost: AI reports cost roughly ₦4 per full report at current rates.
You get $5 free credits when you sign up — enough for ~1,000 reports.

---

## STEP 2 — Set Up the Project on Your Computer

Open your terminal (Command Prompt on Windows, Terminal on Mac).

Run these commands one by one:

```
cd Desktop
mkdir datanaija
cd datanaija
```

Now copy the files you downloaded into this folder:
- App.jsx → goes into a new folder called src/
- main.jsx → also goes into src/
- package.json → stays in the datanaija/ root folder
- vite.config.js → stays in the root
- index.html → stays in the root
- netlify.toml → stays in the root
- netlify/functions/claude.js → goes into netlify/functions/ (create these folders)

Your final folder structure should look like this:

```
datanaija/
├── index.html
├── package.json
├── vite.config.js
├── netlify.toml
├── .gitignore
├── src/
│   ├── main.jsx
│   └── App.jsx
└── netlify/
    └── functions/
        └── claude.js
```

Now install the project dependencies:

```
npm install
```

This will take about a minute and create a node_modules/ folder.

---

## STEP 3 — Test Locally (Optional but Recommended)

Install the Netlify CLI tool:

```
npm install -g netlify-cli
```

Create a file called .env in the root datanaija/ folder with this content:

```
ANTHROPIC_API_KEY=sk-ant-your-actual-key-here
```

Replace sk-ant-your-actual-key-here with your real key from Step 1.

Run the local development server:

```
netlify dev
```

Open your browser to http://localhost:8888
The full app including AI features should work. If it does, you're ready to deploy.

---

## STEP 4 — Push to GitHub

Go to github.com and sign in.
Click the + icon top-right → "New repository".
Name it datanaija, set it to Public or Private, do NOT add a README.
Click "Create repository".

GitHub will show you a set of commands. Back in your terminal, run:

```
git init
git add .
git commit -m "Initial DataNaija deployment"
git branch -M main
git remote add origin https://github.com/YOURUSERNAME/datanaija.git
git push -u origin main
```

Replace YOURUSERNAME with your actual GitHub username.

Your code is now on GitHub.

---

## STEP 5 — Deploy on Netlify

1. Go to app.netlify.com and sign in.
2. Click "Add new site" → "Import an existing project".
3. Click "Deploy with GitHub".
4. Authorize Netlify to access your GitHub.
5. Find and select your datanaija repository.
6. Netlify will auto-detect these settings from netlify.toml:
   - Build command: npm run build
   - Publish directory: dist
   Leave them as they are.
7. Click "Deploy site".

Netlify will build and deploy. Takes about 60–90 seconds.
You will get a URL like: https://random-name-123456.netlify.app

---

## STEP 6 — Add Your API Key to Netlify

This is the critical step. Without it, the AI features will not work.

1. In Netlify, go to your site dashboard.
2. Click "Site configuration" in the left sidebar.
3. Click "Environment variables".
4. Click "Add a variable".
5. Key: ANTHROPIC_API_KEY
6. Value: paste your sk-ant-... key here
7. Click "Save".
8. Go back to "Deploys" and click "Trigger deploy" → "Deploy site".

The redeploy picks up the new environment variable. AI features are now live.

---

## STEP 7 — (Optional) Set a Custom Domain

Instead of random-name-123456.netlify.app, you can use your own domain.

Free option using Netlify subdomain:
1. Go to "Site configuration" → "Site details"
2. Click "Change site name"
3. Type datanaija or datanaija-app (must be unique)
4. Your site is now at datanaija.netlify.app — free forever

If you own a custom domain (e.g. datanaija.com.ng):
1. Go to "Domain management" → "Add a domain"
2. Enter your domain and follow the DNS instructions
3. Netlify handles SSL/HTTPS automatically for free

---

## Updating the App in the Future

Every time you make a change to any file:

```
git add .
git commit -m "Describe what you changed"
git push
```

Netlify detects the push and automatically redeploys within 60 seconds.
Zero manual steps required after initial setup.

---

## Troubleshooting

**"AI error: ANTHROPIC_API_KEY is not set"**
→ You skipped Step 6. Add the environment variable in Netlify and redeploy.

**Build fails with "Cannot find module xlsx"**
→ Run npm install locally and push again. The node_modules install should happen automatically but sometimes the package.json needs a clean commit.

**App loads but shows blank white screen**
→ Open browser DevTools (F12) → Console tab. Share the error message for help.

**"Connection error" on AI report generation**
→ Check that your API key is correct in Netlify environment variables. Also check console.anthropic.com to confirm the key is active and has credits.

**Functions not working (404 on /api/claude)**
→ Confirm netlify.toml is in the root folder and the redirects section is intact.
→ Confirm netlify/functions/claude.js exists at that exact path.

---

## What Each File Does

| File | Purpose |
|------|---------|
| src/App.jsx | The entire DataNaija application |
| src/main.jsx | React entry point — mounts App into the DOM |
| index.html | HTML shell that loads the React app |
| package.json | Lists dependencies (React, xlsx) and build scripts |
| vite.config.js | Build tool configuration |
| netlify.toml | Tells Netlify how to build and where functions live |
| netlify/functions/claude.js | Server-side API proxy — holds your API key securely |
| .gitignore | Prevents node_modules and .env from going to GitHub |

---

## Cost Summary

| Service | Cost |
|---------|------|
| Netlify hosting | Free (100GB bandwidth/month) |
| GitHub repository | Free |
| Custom .netlify.app subdomain | Free |
| Anthropic API | ~₦4 per AI report generated |
| Anthropic free credits | $5 on signup (~1,000 free reports) |

Total monthly cost for moderate usage: ₦0 hosting + small AI usage fees.
