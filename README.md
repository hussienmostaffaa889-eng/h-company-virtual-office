# H Company - Virtual Office

An interactive 3D virtual office for H Company: walk into a small studio, see who is where, click a person to read their card, and work the task board with statuses and a handoff log. English first, with an Arabic / RTL switch.

Live: https://h-company-office.vercel.app

## What is in it

- **3D office** (three.js + React): reception, five department zones with desks and chairs, a meeting room, a lounge corner, pendant lighting, contact shadows, and a wall-mounted task board that draws live counts.
- **People**: low-poly figures with department colour, status ring, idle motion, hover highlight and a name label. Clicking one focuses the camera and opens the person card.
- **Task board**: four statuses (new, in progress, review, done), owner, due date, required output, and a handoff log per task.
- **Today panel, team list, leads register**, and settings for company, departments and people.
- **Persistence**: state is one JSON row in Postgres (Neon), read and written through `/api/state`, with a localStorage mirror so the UI stays usable offline.
- **Language**: English default; the Arabic switch flips copy and RTL layout, including the 3D labels.

Everything that is sample data is labelled **Demo** and can be deleted from Settings. No real staff accounts, AI assistant, Google Calendar, Slack or Notion connections exist yet; those are shown as unavailable rather than faked.

## Run it locally

```bash
npm install
npm run dev
```

Then open the printed local URL. The 3D view is the default on desktop; phones open the 2D board first with the 3D view one tap away.

## Backend

`api/state.js` is a Vercel serverless function using `@neondatabase/serverless`. It creates the table on first call:

```sql
CREATE TABLE office_state (id text PRIMARY KEY, state jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
```

It stores a single row with `id = 'h-company'`. `GET` returns `{ state, updatedAt }`, `PUT` with `{ state }` upserts.

Environment: `DATABASE_URL` (a Neon Postgres connection string). For local use, put it in `.env.local`; on Vercel it is set as a project environment variable.

## Deploy

```bash
vercel deploy --prod
```

The project is `h-company-office` on Vercel. `.env.local` and `.vercel` are ignored by git.

## Stack

Vite, React, three.js, Neon serverless Postgres, deployed on Vercel.
