# WatchBot frontend

The web app for [WatchBot](https://github.com/Amino-101/watch-bot-backend), the competitive intelligence brief generator: set up your company and competitors, connect an AI, run analyses and read the briefs.

![Angular](https://img.shields.io/badge/Angular_19-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)

Standalone components and signals, no NgModules. The API lives in [watch-bot-backend](https://github.com/Amino-101/watch-bot-backend); its README covers the whole setup.

## What's inside

- **Briefs**: market snapshot, threat counts, news matrix with GAP / PARITY / WINS / WATCH verdicts, deep dives, recommendations, export
- **Competitors**: watch list, per competitor sources with a live source tester, AI assisted import
- **Settings**: company profile, organizations and members, AI connection with a test button
- **Admin**: users, roles and the activity log
- **First run setup** that creates the admin account

## Run it

Start the backend on port 8010 first, then:

```bash
npm install
npm start          # http://localhost:4210, proxies /api to http://localhost:8010 (proxy.conf.json)
```

## Build

```bash
npx ng build       # output in dist/frontend
```

A `Dockerfile` and `nginx.conf` are included to serve the build behind nginx.

## Where things are

| Path | What |
|---|---|
| `src/app/pages/brief/` | The brief: snapshot, competitor table, news matrix, deep dives, recommendations |
| `src/app/pages/competitors/` | Watch list, competitor and source forms |
| `src/app/pages/settings/`, `pages/admin/`, `pages/auth/` | Settings, users, activity log, sign in and setup |
| `src/app/components/` | Shared UI kit: shell, sidebar, modal, select, paginator, toasts, chip input |
| `src/app/services/` | API client and app state |
| `src/app/models/api.models.ts` | Types matching the backend API |

Architecture rules shared with RankBot are in [ARCHITECTURE.md](ARCHITECTURE.md).
