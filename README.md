# 2027 Bingo

Predict the year with friends, vote on the predictions, then play bingo as they come true.

## Run it

Needs Node 24 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

To try it with mock data, run `npm run dev:mock`. It sets up four players with five predictions each, "Card 0" to "Card 19", with voting open and no cards dealt. It starts over each time. Log in as `Host` with the password `password`.

For real use, one process serves the site and the API:

```sh
npm run build
npm start          # http://localhost:3000, or set PORT
```

## How a game goes

1. **Predict.** Everyone signs up and submits up to 10 predictions. **The first account to sign up is the host.**
2. **Review.** Voting is open from the start. Everyone gives every prediction a thumbs up or down, and it is approved when it has more ups than downs. The host can remove a prediction.
3. **Play.** Whenever they like, the host deals each player 25 random approved predictions, then ticks predictions off as they come true. Every card updates.

With fewer than 25 approved predictions, the leftover squares stay blank and count as free: a line wins when every prediction in it came true. Dealing is final and closes sign-ups.

## Hosting

- Everything is stored in one SQLite file, `data/bingo.db` (change it with `DB_PATH`). Put it on a persistent disk and back it up.
- Put HTTPS in front, for example a reverse proxy that sets `X-Forwarded-Proto`.
- Sign up yourself before sharing the link, so that you become the host.
- On the site, the host can remove players before dealing, and block them or reset their passwords afterwards. If the host forgets their own: `npm run reset-password -- "Name" "new password"` on the server.

- Set `INVITE_CODE` so that only people who know the code can sign up.

### Railway (works on the free plan)

1. Create a project from this GitHub repo. It builds with the `Dockerfile`.
2. Attach a volume to the service with the mount path `/data`. The server refuses to start on Railway without one.
3. Add the variable `INVITE_CODE`.
4. Under Settings > Networking, generate a domain.

New accounts begin with a 30-day trial. When it ends, choose the Free plan and redeploy, or Railway deletes the volume 30 days later.

### Vercel (pages only)

Vercel can serve the pages, but not the backend. `vercel.json` passes `/api` requests on to the Railway address, so update it there if that address changes. Set `SITE_URL` on Railway to the Vercel address to make Railway backend-only: it then forwards visitors to that page.

## Code

| Folder    | What's in it                                                 |
| --------- | ------------------------------------------------------------ |
| `src/`    | React 19, TanStack Query, React Router, Tailwind 4           |
| `server/` | Hono API on Node's built-in SQLite; Node runs the TypeScript |
| `shared/` | Game rules and bingo scoring, used by both sides             |

`npm test`, `npm run typecheck` and `npm run lint` check it all.
