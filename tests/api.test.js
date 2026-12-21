import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../dist/app.js";
import { Expense } from "../dist/models/expense.model.js";
import { Group } from "../dist/models/group.model.js";
import { Settlement } from "../dist/models/settlement.model.js";
import { User } from "../dist/models/user.model.js";
import { expenseRepository } from "../dist/repositories/expense.repository.js";
import { groupRepository } from "../dist/repositories/group.repository.js";
import { settlementRepository } from "../dist/repositories/settlement.repository.js";
import { userRepository } from "../dist/repositories/user.repository.js";

const jwtConfig = { secret: "isolated-http-test-secret-with-at-least-32-bytes", expiresIn: 3600 };
const owner = "000000000000000000000001";
const member = "000000000000000000000002";
const outsider = "000000000000000000000003";
const groupId = "000000000000000000000004";
const otherGroupId = "000000000000000000000005";

function tokenFor(userId, expiresIn = 3600) {
  return jwt.sign({}, jwtConfig.secret, { algorithm: "HS256", subject: userId, expiresIn });
}

async function startApi(t) {
  const server = createApp("http://localhost:5173", jwtConfig).listen(0, "127.0.0.1");
  t.after(async () => {
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
      });
    }
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");

  return async (method, path, status, token, body) => {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1${path}`, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    assert.equal(response.status, status, `${method} ${path}: ${text}`);
    if (status === 204) {
      assert.equal(text, "");
      return;
    }
    const payload = JSON.parse(text);
    assert.equal(payload.success, status < 400);
    return payload;
  };
}

test("HTTP auth registers and signs in, sanitizes profiles, and rejects invalid requests", async t => {
  let user;
  t.mock.method(userRepository, "create", async fields => {
    if (user) throw new mongoose.mongo.MongoServerError({ code: 11000, message: "fixture duplicate" });
    assert.notEqual(fields.passwordHash, "test-password");
    user = new User({ _id: owner, ...fields });
    return user;
  });
  t.mock.method(userRepository, "findForLogin", async email => user?.email === email ? user : null);
  t.mock.method(userRepository, "findById", async id => user?.id === id ? user : null);
  const api = await startApi(t);
  const credentials = { email: " Alice@Example.com ", password: "test-password" };
  const expected = { id: owner, name: "Alice", email: "alice@example.com" };

  const invalid = await api("POST", "/auth/register", 400, undefined, { ...credentials, name: "Alice", role: "admin" });
  assert.deepEqual(invalid.details, [{ field: "", message: "Unexpected field." }]);
  const registered = await api("POST", "/auth/register", 201, undefined, { ...credentials, name: " Alice " });
  assert.deepEqual(registered.data.user, expected);
  assert.equal((await api("POST", "/auth/register", 409, undefined, { ...credentials, name: "Alice" })).message,
    "A record already exists.");
  const loggedIn = await api("POST", "/auth/login", 200, undefined, credentials);
  assert.deepEqual(loggedIn.data.user, expected);
  assert.deepEqual((await api("GET", "/auth/me", 200, loggedIn.data.token)).data, expected);
  await api("POST", "/auth/login", 401, undefined, { ...credentials, password: "wrong-password" });
  await api("GET", "/auth/me", 401);
  await api("GET", "/auth/me", 401, tokenFor(owner, -10));
  await api("GET", "/auth/me", 404, tokenFor(outsider));
});

test("HTTP groups create, list, show and add members with creator and membership checks", async t => {
  const users = [
    new User({ _id: owner, name: "Alice", email: "alice@example.com", passwordHash: "fixture" }),
    new User({ _id: member, name: "Bob", email: "bob@example.com", passwordHash: "fixture" }),
  ];
  let group;
  t.mock.method(userRepository, "findMembers", async ids => users.filter(user => ids.includes(user.id)));
  t.mock.method(userRepository, "findByEmail", async email => users.find(user => user.email === email) ?? null);
  t.mock.method(groupRepository, "create", async (name, description, userId) => {
    group = new Group({ _id: groupId, name, description, createdBy: userId, members: [userId] });
    return group;
  });
  t.mock.method(groupRepository, "findById", async id => group?.id === id ? group : null);
  t.mock.method(groupRepository, "listForMember", async id =>
    group?.members.some(user => user.toString() === id) ? [group] : []);
  t.mock.method(groupRepository, "addMember", async (id, creator, newMember) => {
    assert.ok(group && group.id === id && group.createdBy.toString() === creator);
    if (group.members.some(user => user.toString() === newMember)) return null;
    group.members.push(new mongoose.Types.ObjectId(newMember));
    return group;
  });

  const api = await startApi(t);
  const ownerToken = tokenFor(owner);
  const memberToken = tokenFor(member);
  const endpoint = `/groups/${groupId}`;
  const created = await api("POST", "/groups", 201, ownerToken, { name: "Trip" });
  assert.equal(created.data.description, "");
  assert.deepEqual(created.data.members, [{ id: owner, name: "Alice", email: "alice@example.com" }]);
  assert.deepEqual((await api("GET", "/groups", 200, memberToken)).data, []);
  await api("GET", endpoint, 403, memberToken);
  const added = await api("POST", `${endpoint}/members`, 200, ownerToken, { email: " Bob@Example.com " });
  assert.equal(added.data.members.length, 2);
  assert.equal((await api("GET", "/groups", 200, memberToken)).data[0].id, groupId);
  assert.deepEqual((await api("GET", endpoint, 200, memberToken)).data, added.data);
  await api("POST", `${endpoint}/members`, 403, memberToken, { email: "alice@example.com" });
  await api("POST", `${endpoint}/members`, 409, ownerToken, { email: "bob@example.com" });
  await api("POST", `${endpoint}/members`, 404, ownerToken, { email: "unknown@example.com" });
});

test("HTTP ledger supports expense CRUD, balance changes and repayment history", async t => {
  const groups = [groupId, otherGroupId].map(id =>
    new Group({ _id: id, name: "Trip", createdBy: owner, members: [owner, member] }));
  const expenses = new Map();
  const settlements = [];
  const fakeSession = {};
  const now = new Date("2026-12-20T00:00:00.000Z");
  const findGroup = id => groups.find(group => group.id === id) ?? null;
  const findExpense = (id, expenseId) => {
    const expense = expenses.get(expenseId);
    return expense?.groupId.toString() === id ? expense : null;
  };
  t.mock.method(mongoose.connection, "transaction", async run => run(fakeSession));
  t.mock.method(groupRepository, "findById", async id => findGroup(id));
  const lock = t.mock.method(groupRepository, "lockLedger", async (id, session) => {
    assert.equal(session, fakeSession);
    return findGroup(id);
  });
  t.mock.method(expenseRepository, "create", async (id, createdBy, data, session) => {
    assert.equal(session, fakeSession);
    const expense = new Expense({ ...data, groupId: id, createdBy, createdAt: now, updatedAt: now });
    expenses.set(expense.id, expense);
    return expense;
  });
  t.mock.method(expenseRepository, "find", async (id, expenseId) => findExpense(id, expenseId));
  t.mock.method(expenseRepository, "update", async (id, expenseId, data) =>
    findExpense(id, expenseId)?.set(data) ?? null);
  t.mock.method(expenseRepository, "remove", async (_id, expenseId) => expenses.delete(expenseId));
  const expenseLedger = id => [...expenses.values()].filter(expense => expense.groupId.toString() === id);
  t.mock.method(expenseRepository, "ledger", async (id, session) => {
    assert.equal(session, fakeSession);
    return expenseLedger(id);
  });
  t.mock.method(expenseRepository, "list", async (id, page, limit, search, splitType) => {
    assert.deepEqual([page, limit, search, splitType], [1, 2, "[trip]", "equal"]);
    const items = expenseLedger(id);
    return { items, total: items.length };
  });
  t.mock.method(settlementRepository, "create", async (id, fromUserId, toUserId, amount, session) => {
    assert.equal(session, fakeSession);
    const settlement = new Settlement({ groupId: id, fromUserId, toUserId, amount, createdAt: now });
    settlements.push(settlement);
    return settlement;
  });
  t.mock.method(settlementRepository, "ledger", async (id, session) => {
    assert.equal(session, fakeSession);
    return settlements.filter(settlement => settlement.groupId.toString() === id);
  });
  t.mock.method(settlementRepository, "list", async (id, page, limit) => {
    assert.deepEqual([page, limit], [1, 20]);
    const items = settlements.filter(settlement => settlement.groupId.toString() === id);
    return { items, total: items.length };
  });

  const api = await startApi(t);
  const group = `/groups/${groupId}`;
  const ownerToken = tokenFor(owner);
  const memberToken = tokenFor(member);
  const expenseBody = {
    description: "[trip] lunch", amount: 101, paidBy: owner, date: "2026-12-20",
    splitType: "equal", participants: [owner, member],
  };
  await api("GET", `${group}/balances`, 403, tokenFor(outsider));
  await api("GET", `${group}/expenses?page=0`, 400, memberToken);
  await api("POST", `${group}/expenses`, 400, ownerToken, { ...expenseBody, paidBy: outsider });
  const { data: expense } = await api("POST", `${group}/expenses`, 201, ownerToken, expenseBody);
  assert.deepEqual(expense.shares, [{ userId: owner, amount: 51 }, { userId: member, amount: 50 }]);
  assert.equal(expense.createdBy, owner);
  const list = await api("GET", `${group}/expenses?limit=2&search=%5Btrip%5D&splitType=equal`, 200, memberToken);
  assert.deepEqual(list.data, { items: [expense], total: 1, page: 1, limit: 2 });
  const endpoint = `${group}/expenses/${expense.id}`;
  await api("PATCH", endpoint, 403, memberToken, { description: "Forbidden edit" });
  await api("DELETE", `/groups/${otherGroupId}/expenses/${expense.id}`, 404, ownerToken);
  await api("PATCH", endpoint, 400, ownerToken, { date: "2026-02-30" });

  const shares = [{ userId: owner, amount: 41 }, { userId: member, amount: 60 }];
  const custom = await api("PATCH", endpoint, 200, ownerToken, { splitType: "custom", shares });
  assert.deepEqual(custom.data.shares, shares);
  await api("PATCH", endpoint, 400, ownerToken, { amount: 100 });
  const updated = await api("PATCH", endpoint, 200, ownerToken, { description: "Lunch" });
  assert.deepEqual(updated.data.shares, shares);

  const balances = await api("GET", `${group}/balances`, 200, memberToken);
  assert.deepEqual(balances.data.suggestions, [{ fromUserId: member, toUserId: owner, amount: 60 }]);
  await api("POST", `${group}/settlements`, 400, memberToken, { toUserId: member, amount: 1 });
  await api("POST", `${group}/settlements`, 409, memberToken, { toUserId: owner, amount: 61 });
  const writesBeforeRepayment = lock.mock.callCount();
  const repayment = await api("POST", `${group}/settlements`, 201, memberToken, { toUserId: owner, amount: 60 });
  assert.equal(lock.mock.callCount(), writesBeforeRepayment + 1);
  assert.equal(repayment.data.fromUserId, member);
  await api("POST", `${group}/settlements`, 409, memberToken, { toUserId: owner, amount: 1 });
  const settled = await api("GET", `${group}/balances`, 200, ownerToken);
  assert.deepEqual(settled.data.suggestions, []);
  assert.deepEqual(settled.data.balances.map(balance => balance.net), [0, 0]);

  await api("DELETE", endpoint, 204, ownerToken);
  const history = await api("GET", `${group}/settlements`, 200, memberToken);
  assert.deepEqual(history.data, { items: [repayment.data], total: 1, page: 1, limit: 20 });
});
