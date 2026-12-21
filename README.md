# SplitEase Backend

SplitEase is an Express and TypeScript API for tracking shared INR expenses and the repayments that settle them. It is the backend for the SplitEase MERN application submitted for the Frigga Cloud Software Developer Intern assessment.

[Frontend repository](https://github.com/phutaneayush12-a22y/splitease-frontend) · [Application screenshots](https://github.com/phutaneayush12-a22y/splitease-frontend#application-screenshots)

## Real-world problem

Roommates, travel groups, and friends often track shared costs in chats or spreadsheets. Uneven shares, expenses that involve only some members, and partial repayments make it difficult to work out who owes whom.

## Proposed solution

Give each group a shared ledger. Members record who paid and how the cost should be split. SplitEase calculates member balances, suggests repayments, and preserves a history of payments recorded by the group.

## Features and functionality

- Register and sign in with expiring JWT bearer tokens.
- Create groups, list memberships, and add registered users by email as the group creator.
- Record equal or custom expense shares for selected participants. Expense creators can edit or delete their own entries.
- Review balances and repayment suggestions, record full or partial repayments, and browse repayment history.

## API Documentation

The complete API reference, including all 15 endpoints, request payloads, response structures, authentication, authorization and error responses, is available in [docs/API.md](docs/API.md).

## Technology stack

Node.js, Express 5, TypeScript, MongoDB, Mongoose, Zod, JWT, bcrypt, Helmet, CORS, and Node's built-in test runner.

## Installation and environment configuration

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

Use a fresh JWT secret per environment and keep it in the local environment configuration.

## Run the backend

Use `npm run dev` for the development watcher. Use the following commands to run the compiled backend.

```sh
npm run build
npm start
```

Startup validates configuration, connects to MongoDB, initializes the application indexes and starts accepting requests. With the default port, `GET http://localhost:5000/api/v1/health` reports server and database status.

## Backend architecture and folder structure

- `src/routes/index.ts` mounts the health and domain routers under `/api/v1`. Feature controllers handle HTTP inputs and responses. Services enforce authorization and apply business rules.
- `src/validators/` contains Zod request schemas. `src/middlewares/` verifies bearer tokens and converts known failures to JSON errors. Registration hashes passwords with bcrypt, and registration and login issue expiring JWTs.
- `src/models/` defines users, groups, expenses and settlements. `src/repositories/` contains Mongoose queries and session-aware mutations. Group creators can add registered users by email. Expense creators can edit or delete their own expenses.
- The ledger stores integer INR paise, preserves each expense's participant shares and derives current balances from expenses and repayments. The group ledger revision serializes financial writes within MongoDB transactions. The balance endpoint reads a snapshot and computes suggested repayments on demand.

| Path | Responsibility |
| --- | --- |
| `src/app.ts`, `src/server.ts` | Configure Express and start the server after database initialization |
| `src/routes/`, `src/api/` | Central router and feature routers, controllers, and services |
| `src/middlewares/`, `src/validators/` | Authentication, validation, and error handling |
| `src/models/`, `src/repositories/` | Mongoose schemas, queries, and session-aware writes |
| `src/config/`, `src/constants/`, `src/utils/` | Startup configuration, shared constants, and ledger calculations |
| `tests/`, `docs/` | Automated checks and API contracts |

## MongoDB collections and relationships

| Collection | Data and references |
| --- | --- |
| `users` | Accounts with unique email addresses and password hashes |
| `groups` | Group information, creator and member references to users, and a ledger revision used to coordinate writes |
| `expenses` | Group, creator and payer references, amount, date, split type, and embedded shares linked to users |
| `settlements` | Group, payer and recipient references, recorded amount, and timestamps |

A user can belong to multiple groups. Each expense or settlement belongs to one group. Balances and suggested repayments are derived from the ledger.

## Testing and verified results

The developer verified TypeScript typecheck and production compilation. The recorded backend verification reported **13 passing tests and zero failures**.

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

## AI Development Experience — CodeZero

| Development activity | How CodeZero assisted | Independent verification | Final outcome |
| --- | --- | --- | --- |
| Backend foundation and MongoDB integration | Generated the modular Express and TypeScript foundation, centralized routing, database configuration, and health endpoint. | The developer installed dependencies, verified compilation, resolved Atlas network and authentication issues, and called the health endpoint. | The backend connected to Atlas and the health endpoint returned HTTP `200`. |
| Core backend API implementation | Helped develop Mongoose models and repositories, authentication, group management, expense splitting, balance calculations, and settlements. | The developer successfully ran TypeScript typecheck and the production build. | The backend compiled with the core shared-expense workflows implemented. |
| Testing and API documentation | Generated automated tests for splits, balances, repayment suggestions, authentication, and authorization. | Backend verification reported 13 passing tests and zero failures. HTTP tests used repository fixtures. | API contracts are documented in [docs/API.md](docs/API.md). Concurrent MongoDB transactions remain an integration-testing limitation. |
| React frontend development | Helped build React pages, component-specific hooks, typed API services, authentication, a responsive UI, and group expense workflows. | The developer launched the application and exercised the available frontend workflows. | The frontend provides a workspace for groups, expenses, balances, and repayments. |
| Authentication redirect debugging | Identified a stale protected-route redirect that caused HTTP `403` after switching accounts and corrected login, registration, and logout navigation. | Typecheck passed after the correction. The complete multi-account workflow was not verified. | Login and registration replace the current entry with `/dashboard`. Logout clears the session and replaces the current entry with `/login`. Backend group authorization was preserved. |
