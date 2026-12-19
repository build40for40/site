import { expect, test } from "vitest";
import { testDb, addProblem } from "./test-db";
import worker from "./index";

test("lists every name a payment was credited as, alphabetically and once each, and only counts the anonymous ones", async () => {
  const { db, sqlite } = testDb();
  const problem = addProblem(sqlite);
  for (const [i, problemId, day, name, email] of [
    [1, problem, null, "Santa", "elf@example.com"],
    [2, problem, null, "zed", "zed@example.com"],
    [3, null, 20, "santa", "other@example.com"],
    [4, null, null, "Ada", "elf@example.com"],
    [5, problem, null, null, "quiet@example.com"],
    [6, null, 28, "Anonymous", "quiet@example.com"],
    [7, problem, null, null, null],
    [8, problem, null, "Samira Test", "tester@example.com"],
    [9, problem, null, "The", "gobbler@example.com"],
  ] as const) sqlite.prepare("INSERT INTO payments (id, problem_id, day, name, email, amount, currency, livemode, paid_at) VALUES (?, ?, ?, ?, ?, 400, 'usd', 1, 't')").run(`cs_${i}`, problemId, day, name, email);

  const response = await worker.fetch(new Request("https://example.com/api/backers"), { DB: db } as Env, {} as ExecutionContext);
  const body = await response.text();
  expect(JSON.parse(body)).toEqual({ names: ["Ada", "Santa", "The Grateful Gobbler", "zed"], anonymous: 2 });
  expect(body).not.toContain("@");
});
