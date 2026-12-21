# SplitEase API

The default base URL is `http://localhost:5000/api/v1`. The paths below are relative to that base. Send JSON request bodies with `Content-Type: application/json`. Requests with validated body or query schemas reject unknown fields.

All IDs are 24-character hexadecimal MongoDB ObjectId strings. The API canonicalizes accepted IDs to lowercase. All amounts are INR paise. Expense and repayment amounts are integers from 1 to 9,007,199,254,740,991. Individual shares may be zero. Response timestamps are ISO 8601 UTC strings.

Protected routes require `Authorization: Bearer <token>`. Registration and login both return an HS256 access token. Its subject identifies the user, and its expiration is set by the server. For standard JSON successes, the body is `{"success":true,"data":...}`. The endpoint table gives the exact value under `data`. Health has its own envelope, and deletion returns an empty body.

## Endpoints

| Method and path | Access | Request body or query | Success |
| --- | --- | --- | --- |
| `GET /health` | Public | None | `200` with the health response below |
| `POST /auth/register` | Public | `{"name":"Alice","email":"alice@example.com","password":"example-password"}` | `201` with `{user: User, token: string}` |
| `POST /auth/login` | Public | `{"email":"alice@example.com","password":"example-password"}` | `200` with `{user: User, token: string}` |
| `GET /auth/me` | Bearer token | None | `200 User` |
| `POST /groups` | Bearer token | `{"name":"Trip","description":"Weekend trip"}`. Description is optional. | `201 Group` with the caller as creator and first member |
| `GET /groups` | Bearer token | None | `200 Group[]` containing the caller's memberships |
| `GET /groups/{groupId}` | Group member | None | `200 Group` |
| `POST /groups/{groupId}/members` | Group creator | `{"email":"bob@example.com"}` | `200 Group` with the added member |
| `POST /groups/{groupId}/expenses` | Group member | Expense create body below | `201 Expense` |
| `GET /groups/{groupId}/expenses` | Group member | Optional `page`, `limit`, `search` and `splitType` | `200 Page<Expense>` |
| `PATCH /groups/{groupId}/expenses/{expenseId}` | Group member who created the expense | Expense patch body below | `200 Expense` |
| `DELETE /groups/{groupId}/expenses/{expenseId}` | Group member who created the expense | None | `204` with an empty body |
| `GET /groups/{groupId}/balances` | Group member | None | `200` with the balance payload below |
| `POST /groups/{groupId}/settlements` | Group member who owes money | `{"toUserId":"000000000000000000000001","amount":50}` | `201 Settlement` |
| `GET /groups/{groupId}/settlements` | Group member | Optional `page` and `limit` | `200 Page<Settlement>` |

Names are trimmed and must contain 1 to 100 characters. Group descriptions are trimmed, limited to 500 characters and default to an empty string. Emails are trimmed, lowercased, validated and limited to 254 characters. Registration requires a password of at least eight characters as counted by JavaScript string length. Login requires a nonempty password. Both enforce bcrypt's 72 UTF-8 byte limit. Member addition requires an existing registered email.

## Request bodies

### Create an expense

```json
{
  "description": "Lunch",
  "amount": 101,
  "paidBy": "000000000000000000000001",
  "date": "2026-12-20",
  "splitType": "equal",
  "participants": ["000000000000000000000001", "000000000000000000000002"]
}
```

All fields in this example are required. Descriptions are trimmed and must contain 1 to 500 characters. `date` is a valid calendar date in `YYYY-MM-DD` format and is returned as midnight UTC. Payer and participants must belong to the group. The participant array must be nonempty and contain unique user IDs. The authenticated caller becomes `createdBy` and may choose any group member as `paidBy`.

- `equal` calculates shares in participant order. A 101-paise expense split between two users assigns 51 and 50 paise. Omit `shares`.
- `custom` requires `shares`, an array of `{"userId":"<participant id>","amount":<integer paise>}` objects. Supply one share per participant. Share amounts must sum to the expense amount. The response orders shares by `participants`.

### Patch an expense

Send one or more expense create fields. The server validates the merged expense. Metadata changes preserve the participant snapshot. A custom expense requires replacement shares when its amount or participant set changes, or when switching from equal to custom. Switching to equal recalculates shares from the merged participant order.

```json
{
  "splitType": "custom",
  "shares": [
    {"userId":"000000000000000000000001","amount":41},
    {"userId":"000000000000000000000002","amount":60}
  ]
}
```

### Record a settlement

Send exactly `toUserId` and `amount` as shown in the endpoint table. The caller is the sender. The recipient must be another group member with a positive net balance. The caller must have a negative net balance. The amount may not exceed either the caller's debt or the recipient's credit at commit time. The endpoint records an external repayment.

## Response bodies

### Health

```json
{
  "success": true,
  "message": "Server is running and MongoDB is connected.",
  "data": {"server":"running","mongodb":"connected"}
}
```

### User and group

A `User` has exactly `id`, `name` and `email`, all strings. The same shape appears in `members` and in the registration and login results.

```json
{
  "success": true,
  "data": {
    "id": "000000000000000000000004",
    "name": "Trip",
    "description": "Weekend trip",
    "createdBy": "000000000000000000000001",
    "members": [
      {"id":"000000000000000000000001","name":"Alice","email":"alice@example.com"},
      {"id":"000000000000000000000002","name":"Bob","email":"bob@example.com"}
    ],
    "createdAt": "2026-12-20T12:00:00.000Z",
    "updatedAt": "2026-12-20T12:01:00.000Z"
  }
}
```

Groups are sorted by creation time descending, then by ID descending. Members appear in the group's stored member order.

### Expense

```json
{
  "success": true,
  "data": {
    "id": "000000000000000000000006",
    "groupId": "000000000000000000000004",
    "createdBy": "000000000000000000000001",
    "paidBy": "000000000000000000000001",
    "description": "Lunch",
    "amount": 101,
    "date": "2026-12-20T00:00:00.000Z",
    "splitType": "equal",
    "participants": ["000000000000000000000001","000000000000000000000002"],
    "shares": [
      {"userId":"000000000000000000000001","amount":51},
      {"userId":"000000000000000000000002","amount":50}
    ],
    "createdAt": "2026-12-20T12:02:00.000Z",
    "updatedAt": "2026-12-20T12:02:00.000Z"
  }
}
```

### Balances and suggestions

Every current group member has a row, including members with zero activity. `paid` and `owed` total expense payments and shares. `sent` and `received` total recorded repayments. `net = paid - owed + sent - received`. Positive values are credits and negative values are debts. Suggestions are deterministic and based on the current ledger snapshot.

```json
{
  "success": true,
  "data": {
    "groupId": "000000000000000000000004",
    "balances": [
      {"userId":"000000000000000000000001","paid":101,"owed":51,"sent":0,"received":0,"net":50},
      {"userId":"000000000000000000000002","paid":0,"owed":50,"sent":0,"received":0,"net":-50}
    ],
    "suggestions": [
      {"fromUserId":"000000000000000000000002","toUserId":"000000000000000000000001","amount":50}
    ]
  }
}
```

### Settlement

```json
{
  "success": true,
  "data": {
    "id": "000000000000000000000008",
    "groupId": "000000000000000000000004",
    "fromUserId": "000000000000000000000002",
    "toUserId": "000000000000000000000001",
    "amount": 50,
    "createdAt": "2026-12-20T12:03:00.000Z"
  }
}
```

### Paginated responses

Expense and settlement lists return `{"success":true,"data":{"items":[],"total":0,"page":1,"limit":20}}` when empty. `items` contains the resource objects above and `total` counts matching records across all pages. Query values must be positive decimal integers without leading zeroes. `page` defaults to 1 and is capped at 100,000. `limit` defaults to 20 and is capped at 100.

Expenses are ordered by expense date descending, then ID descending. Optional `search` is a case-insensitive literal substring of the description, trimmed to a nonempty string of at most 100 characters. Optional `splitType` accepts `equal` or `custom`. Settlement history is ordered by creation time descending, then ID descending.

## Error responses

Errors use `{"success":false,"message":"<message>"}`. Schema errors add a `details` array. Each item contains a dot-delimited `field` and a Zod validation `message`. A root-level error uses an empty field name. This response shows an invalid group ID.

```json
{
  "success": false,
  "message": "Invalid request.",
  "details": [{"field":"groupId","message":"Invalid ID"}]
}
```

| Status | Condition | Message |
| --- | --- | --- |
| `400` | Schema validation fails | `Invalid request.` with `details` |
| `400` | JSON parser rejects the body | `Invalid request body.` |
| `400` | Expense payer or participant is outside the group | `Payer and participants must be group members.` |
| `400` | Duplicate split participants | `Each participant can appear only once.` |
| `400` | Shares supplied for an equal split | `Equal splits calculate their own shares.` |
| `400` | Custom share count is missing or incorrect | `Provide one custom share per participant.` |
| `400` | Custom share IDs are repeated or differ from participants | `Custom shares must match the participants.` |
| `400` | Custom shares do not sum to the amount | `Custom shares must sum to the expense amount.` |
| `400` | Settlement sender and recipient are the same | `You cannot repay yourself.` |
| `400` | Settlement recipient is outside the group | `The recipient must be a group member.` |
| `401` | Bearer header missing or malformed on a protected route | `Bearer token required.` |
| `401` | JWT invalid or expired | `Invalid or expired token.` |
| `401` | Login credentials are incorrect | `Invalid email or password.` |
| `403` | Caller is outside the group | `Group membership required.` |
| `403` | Noncreator attempts to add a member | `Only the group creator can add members.` |
| `403` | Noncreator attempts to edit or delete an expense | `Only the expense creator can change it.` |
| `404` | Group is absent | `Group not found.` |
| `404` | Expense is absent in the specified group | `Expense not found.` |
| `404` | Current profile or member lookup finds no user | `User not found.` |
| `404` | Request falls through registered routes | `Route not found.` |
| `409` | Unique constraint fails, such as duplicate registration email | `A record already exists.` |
| `409` | User already belongs to the group | `User is already a group member.` |
| `409` | Settlement payer has no debt or recipient has no credit | `Repayment requires a debtor and a creditor.` |
| `409` | Settlement amount exceeds debt or credit | `Repayment exceeds the current debt or credit.` |
| `409` | A balance exceeds the safe JSON paise range | `Ledger totals exceed the supported paise range.` |
| `413` | JSON body exceeds 100 KiB | `Request body is too large.` |
| `415` | Unsupported JSON request encoding or charset | `Unsupported request body encoding.` |
| `500` | Unexpected server error | `Internal server error.` |
| `503` | Health detects a disconnected database, or the error handler recognizes a database network or server-selection failure | `Server is running and MongoDB is disconnected.` |
