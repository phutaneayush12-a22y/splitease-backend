# SplitEase Backend

SplitEase is an Express and TypeScript API for tracking shared INR expenses and the repayments that settle them. The [API reference](docs/API.md) documents all routes, request fields, permissions and response bodies.

## Local setup

Use Node.js 20.19 or later, npm, and a MongoDB replica set or sharded cluster that supports transactions. MongoDB Atlas supports the ledger's transaction and snapshot requirements.

Run the dependency install from the backend directory.

```sh
npm install
```

For a new checkout, copy `.env.example` to `.env` and set the values below. Keep an existing local `.env` when resuming work.

| Variable | Value |
| --- | --- |
| `PORT` | HTTP port, default `5000` |
| `MONGODB_URI` | MongoDB connection URI including the database name |
| `FRONTEND_URL` | Allowed HTTP or HTTPS frontend origin, such as `http://localhost:5173` |
| `JWT_SECRET` | Unique, randomly generated secret of at least 32 UTF-8 bytes |
| `JWT_EXPIRES_IN` | Positive duration such as `1h`, `15m` or `3600` seconds. Defaults to one hour. |

Use a fresh JWT secret per environment and keep it in the local environment configuration. Use `npm run dev` for the development watcher. Use the following commands to run the compiled backend.

```sh
npm run build
npm start
```

Startup validates configuration, connects to MongoDB, initializes the application indexes and starts accepting requests. With the default port, `GET http://localhost:5000/api/v1/health` reports server and database status.

## Architecture and features

- `src/routes/index.ts` mounts the health and domain routers under `/api/v1`. Feature controllers handle HTTP inputs and responses. Services enforce authorization and apply business rules.
- `src/validators/` contains Zod request schemas. `src/middlewares/` verifies bearer tokens and converts known failures to JSON errors. Registration hashes passwords with bcrypt, and registration and login issue expiring JWTs.
- `src/models/` defines users, groups, expenses and settlements. `src/repositories/` contains Mongoose queries and session-aware mutations. Group creators can add registered users by email. Expense creators can edit or delete their own expenses.
- The ledger stores integer INR paise, preserves each expense's participant shares and derives current balances from expenses and repayments. The group ledger revision serializes financial writes within MongoDB transactions. The balance endpoint reads a snapshot and computes suggested repayments on demand.

## Testing

```sh
npm run typecheck
npm test
```

`npm test` builds the current sources and runs Node's built-in test runner. Unit tests cover remainder distribution, custom-share validation, balance arithmetic, overflow and settlement suggestions. HTTP tests start the Express app on an ephemeral loopback port and use in-memory repository fixtures. They exercise authentication, group permissions, expense changes, balance updates and repayment history without connecting to MongoDB or using `.env`.

## Known limitations

- Settlements record payments made elsewhere. Editing or deleting an expense can change balances after a repayment, while the original repayment remains in history.
- Suggestions use a deterministic greedy algorithm. The number of suggested transfers can exceed the global minimum.
- Balances read the group's full ledger on demand. Values outside JavaScript's safe-integer paise range return `409`.
- Access tokens expire and have no refresh or revocation endpoints. Login attempts have no application-level rate limiting.
- The default tests substitute repository and transaction fixtures. Replica-set retry behavior and concurrent repayments require a separate integration environment to verify.
