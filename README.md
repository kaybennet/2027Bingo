# 2027 Bingo

Predict the year with friends, vote on the predictions, then play bingo as they come true.

## Run it

Needs Node 24 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

To try it with mock data, run `npm run dev:mock`. It sets up four players and the predictions "Card 0" to "Card 25", each with one yes vote, with no cards dealt. It starts over each time. It uses the DynamoDB table `bingo-2027-mock`, so it needs an AWS CLI login that can read and write that table. Log in as `Host` with the password `password`.

Local games are kept in `data/game.json`.

## How a game goes

1. **Predict.** Everyone signs up and submits up to 10 predictions. **The first account to sign up is the host.**
2. **Review.** Voting is open from the start. Everyone gives the others' predictions a thumbs up or down, and it is approved when it has more ups than downs. The host can reword or remove a prediction; rewording keeps its votes and still works after the deal. Before the deal, the host also has a list of all predictions with their votes, worst first, to reword or remove them.
3. **Play.** Whenever they like, the host deals each player 25 random approved predictions, then everyone marks squares on their own card as they come true. If others have marked a prediction that you have too, its square gets a dashed border as a hint.

With fewer than 25 approved predictions, the leftover squares stay blank and count as free: a line wins when every prediction in it came true. Dealing is final and closes sign-ups.

## Hosting

Vercel serves the pages and runs the API as a function (`api/index.ts`). The game is in a DynamoDB table, with one row each for the game itself, every player, prediction (including its votes), card and login.

1. Create a DynamoDB table with the string partition key `id`, provisioned capacity without auto scaling (20 read and 20 write units), and point-in-time recovery for backups. The fixed capacity caps the cost: too many requests are slowed down or refused instead of billed, and AWS gives 25 units of each away for free. Keep it near the function's region in `vercel.json` (`arn1` is Stockholm, `eu-north-1`).
2. Create an IAM user that may only use `dynamodb:GetItem`, `Scan`, `PutItem`, `DeleteItem` and `BatchWriteItem` on that table.
3. In the Vercel project, set these variables:

| Variable                                                 | Value                                         |
| -------------------------------------------------------- | --------------------------------------------- |
| `DYNAMODB_TABLE`                                         | The table's name                              |
| `BINGO_AWS_REGION`                                       | Its region, such as `eu-north-1`              |
| `BINGO_AWS_ACCESS_KEY_ID`, `BINGO_AWS_SECRET_ACCESS_KEY` | The IAM user's key                            |
| `INVITE_CODE`                                            | Optional: only people who know it can sign up |

Sign up yourself before sharing the link, so that you become the host.

On the site, the host can rename players (logging in works with both the original and the new name), remove them before dealing and block them or reset their passwords afterwards. If the host forgets their own, run `npm run reset-password -- "Name" "new password"` with `DYNAMODB_TABLE` set.

Every change is one transaction that only goes through if the game row's `version` is still the one it started from. A transaction can write 100 rows, so dealing works for up to 99 players.

## Code

| Folder    | What's in it                                       |
| --------- | -------------------------------------------------- |
| `src/`    | React 19, TanStack Query, React Router, Tailwind 4 |
| `server/` | Hono API and storage: DynamoDB, or a file locally  |
| `shared/` | Game rules and bingo scoring, used by both sides   |

`npm test`, `npm run typecheck` and `npm run lint` check it all.
