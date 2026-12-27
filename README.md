# 2027 Bingo

Predict the year with friends, vote on the predictions, then play bingo as they come true.

## Run it

Needs Node 24 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

For real use, one process serves the site and the API:

```sh
npm run build
npm start          # http://localhost:3000, or set PORT
```

## How a game goes

1. **Predict.** Everyone signs up and submits up to 10 predictions. **The first account to sign up is the host.**
2. **Review.** Players keep or drop each other's predictions without seeing the author. A prediction is approved when more people keep it than drop it.
3. **Play.** The host deals each player 25 random approved predictions, then ticks predictions off as they come true. Every card updates.

Dealing needs at least 25 approved predictions, so at least 3 players. It is final and closes sign-ups.

## Hosting

- Everything is stored in one SQLite file, `data/bingo.db` (change it with `DB_PATH`). Put it on a persistent disk and back it up.
- Put HTTPS in front, for example a reverse proxy that sets `X-Forwarded-Proto`.
- Sign up yourself before sharing the link, so that you become the host.
- Forgotten password: `npm run reset-password -- "Name" "new password"` on the server.

## Code

| Folder    | What's in it                                                 |
| --------- | ------------------------------------------------------------ |
| `src/`    | React 19, TanStack Query, React Router, Tailwind 4           |
| `server/` | Hono API on Node's built-in SQLite; Node runs the TypeScript |
| `shared/` | Game rules and bingo scoring, used by both sides             |

`npm test`, `npm run typecheck` and `npm run lint` check it all.
