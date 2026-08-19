# MY Bharat — Success Stories

Next.js application for the MY Bharat Success Stories landing page, built pixel-perfect from Figma using the [UX4G Design System 3.0](https://doc.ux4g.gov.in/).

## Tech Stack

- Next.js 16 (App Router)
- React 19 + TypeScript
- UX4G Design System (`ux4g-web-components`)

## Project Structure

```
newtemp/
├── docs/                          # Documentation (Markdown files)
│   ├── IMPLEMENTATION_PLAN.md
│   └── New-IMPLEMENTATION_PLAN.md
├── public/                        # Static assets served at /
│   ├── images/
│   └── icons/
├── src/                           # All application source code
│   ├── app/                       # Next.js App Router (routes, layouts)
│   │   ├── layout.tsx             # Root layout + UX4G global styles
│   │   ├── page.tsx               # Home / landing route
│   │   └── globals.css            # Minimal project CSS overrides
│   ├── components/
│   │   ├── Ux4gProvider.tsx       # UX4G JS runtime (client)
│   │   ├── layout/                # Header, Footer, Skip link
│   │   ├── landing/               # Landing page sections
│   │   └── ui/                    # Thin UX4G wrappers
│   ├── hooks/
│   ├── lib/                       # Constants, utils, validators
│   ├── styles/                    # Figma token overrides (if needed)
│   └── types/                     # TypeScript types
├── .env.example
├── next.config.ts
├── package.json
└── tsconfig.json
```

### Folder conventions

| Folder | Purpose |
|--------|---------|
| `docs/` | Plans, audits, checklists — **not** bundled into the app |
| `src/` | All TypeScript/React source (standard Next.js `src` directory) |
| `src/app/` | Routes and layouts only |
| `src/components/` | Reusable UI and feature components |
| `public/` | Images, icons, favicons — referenced as `/images/...` |

## Getting Started

```bash
# Install dependencies
npm install

# Create the runtime environment file (Next.js reads `.env` from repo root)
cp .env.example .env
# Or copy from `.env/.env` if you maintain env there:
# cp .env/.env .env

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Preview on your phone (same Wi‑Fi)

1. Stop the normal dev server if it is running.
2. Start LAN mode: `npm run dev:lan`
3. On the laptop, run `ipconfig` and copy the Wi‑Fi **IPv4 Address** (e.g. `192.168.1.42`).
4. On your phone (same Wi‑Fi), open `http://<that-ip>:3000`.

`npm run dev` is unchanged for other developers. Use `dev:lan` only when you need phone preview.

## UX4G Setup

UX4G is integrated in `src/app/layout.tsx`:

1. `import 'ux4g-web-components/styles.css'` — global CSS bundle (in `src/app/layout.tsx`)
2. `import 'ux4g-web-components/design-system'` — client runtime (in `src/components/Ux4gProvider.tsx`)

Use `className="ux4g-*"` on native HTML elements. See [UX4G Storybook](https://doc.ux4g.gov.in/web) for component class names.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server (localhost) |
| `npm run dev:lan` | Dev server on LAN — open from phone on same Wi‑Fi |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |

## References

- [Figma Design](https://www.figma.com/design/UyEu6qA9Mnug1Eyk0gKtzz/successtory-myb?node-id=1-24454)
- [UX4G Documentation](https://doc.ux4g.gov.in/)
- [UX4G Quick Start](https://doc.ux4g.gov.in/web/?path=/story/getting-started-quick-start-guide--quick-start)
