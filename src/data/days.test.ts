import { expect, test } from "vitest";
import { buildBoard, dotFor, mergedSponsors, sponsorCount, statusLabel, tones, type Idea } from "./days";

const idea = (id: string, amount: number): Idea => ({ id, title: id, problem: id, sponsors: amount ? [{ name: "Anonymous", amount }] : [] });
const beforeDayOne = Date.parse("2026-10-29T12:00:00Z");

test("only merges the same named email identity, and counts anonymous payments separately", () => {
  const sponsors = [
    { name: "Ada", amount: 4, group: "email-one" },
    { name: "Ada Company", amount: 40, group: "email-one" },
    { name: "Ada", amount: 80, group: "email-two" },
    { name: "Anonymous", amount: 140, group: "email-one" },
    { name: "Anonymous", amount: 4, group: "email-one" },
    { name: "Ada", amount: 4 },
  ];
  expect(mergedSponsors(sponsors).map(({ name, amount }) => ({ name, amount }))).toEqual([
    { name: "Anonymous", amount: 140 }, { name: "Ada", amount: 80 },
    { name: "Ada", amount: 44 }, { name: "Anonymous", amount: 4 }, { name: "Ada", amount: 4 },
  ]);
  expect(sponsorCount(sponsors)).toBe(5);
  expect(sponsors[0].amount).toBe(4);
});

test("$0 problems go to the pool even while days are free, and funded ones fill the days by amount", () => {
  const board = buildBoard([idea("free", 0), idea("small", 10), idea("big", 50)], {}, beforeDayOne);
  expect(board.days.filter((d) => d.idea).map((d) => d.idea!.id)).toEqual(["big", "small"]);
  expect(board.days.filter((d) => d.status === "open").length).toBeGreaterThan(0);
  expect(board.pool.map((p) => p.idea.id)).toEqual(["free"]);
});


test("on a tie, the idea sent in first gets the earlier day", () => {
  const sent = (id: string, submittedAt: string) => ({ ...idea(id, 10), submittedAt });
  const board = buildBoard([sent("later", "2026-10-02T09:00:00.000Z"), sent("first", "2026-10-01T09:00:00.000Z")], {}, beforeDayOne);
  expect(board.days.filter((d) => d.idea).map((d) => d.idea!.id)).toEqual(["first", "later"]);
});

test("a day that sank shows as shipwrecked, keeps its idea and isn't counted as shipped", () => {
  const sunk = { ...idea("sous", 10), buildTime: "4:40:00", appUrl: "/sous/", recordingUrl: "#", shorts: [], wrecked: true };
  const board = buildBoard([idea("sous", 50), idea("next", 20)], { 1: sunk }, Date.parse("2026-11-03T08:00:00Z"));
  expect(board.days[0]).toMatchObject({ status: "wrecked", idea: { id: "sous" } });
  expect(board.days.filter((d) => d.status === "shipped")).toHaveLength(0);
  expect(board.days[1]).toMatchObject({ status: "queued", idea: { id: "next" } });
  expect(statusLabel(board.days[0], board.today)).toBe("Shipwrecked");
});

test("a shipped idea keeps its day with live sponsors and doesn't take another one", () => {
  const shipped = { ...idea("joyo", 10), buildTime: "4:40:00", appUrl: "/joyo/", recordingUrl: "#", shorts: [] };
  const board = buildBoard([idea("joyo", 50), idea("next", 20)], { 1: shipped }, Date.parse("2026-11-02T16:00:00Z"));
  expect(board.days[0].idea).toMatchObject({ id: "joyo", appUrl: "/joyo/", sponsors: [{ amount: 50 }] });
  expect(board.days.filter((d) => d.idea).map((d) => d.idea!.id)).toEqual(["joyo", "next"]);
});

test("a shipped day shows the title from history, even when the submission says something else", () => {
  const shipped = { ...idea("fuel", 10), title: "Forgetting urgent tasks with ADHD", buildTime: "4:40:00", appUrl: "/spectrum/", recordingUrl: "#", shorts: [] };
  const board = buildBoard([{ ...idea("fuel", 14), title: "Forgotten fuel refills" }], { 1: shipped }, Date.parse("2026-11-02T16:00:00Z"));
  expect(board.days[0].idea).toMatchObject({ title: "Forgetting urgent tasks with ADHD", problem: "fuel", sponsors: [{ amount: 14 }] });
});

test("nothing goes live or locks: a day without history takes the next idea in the queue, whatever the clock says", () => {
  const ideas = [idea("ours", 50), idea("late", 120), idea("third", 30)];
  const during = buildBoard(ideas, {}, Date.parse("2026-11-02T11:00:00Z"));
  expect(during.days.filter((d) => d.idea).map((d) => [d.status, d.idea!.id])).toEqual([["queued", "late"], ["queued", "ours"], ["queued", "third"]]);
  expect(during.days.some((d) => d.status === "live")).toBe(false);
});

test("a guest day shows as shipped once it has history, and keeps the day's own sponsors", () => {
  const shipped = { ...idea("guest-day-15", 0), buildTime: "4:40:00", appUrl: "/a-line/", recordingUrl: "#", shorts: [] };
  const sponsors = { 15: [{ name: "Ada", amount: 40 }] };
  const during = buildBoard([], {}, Date.parse("2026-11-20T18:00:00Z"), sponsors);
  expect(during.days[14]).toMatchObject({ status: "guest", sponsors: sponsors[15] });
  const after = buildBoard([], { 15: shipped }, Date.parse("2026-11-20T18:00:00Z"), sponsors);
  expect(after.days[14]).toMatchObject({ status: "shipped", idea: { id: "guest-day-15", appUrl: "/a-line/", sponsors: sponsors[15] } });
});

test("a guest day keeps its label, and once it has run it's plain green or red like any other day", () => {
  const shipped = { ...idea("guest-day-15", 0), buildTime: "4:40:00", appUrl: "/a-line/", recordingUrl: "#", shorts: [] };
  const before = buildBoard([], {}, Date.parse("2026-11-19T18:00:00Z"));
  expect(before.days[14]).toMatchObject({ status: "guest", guest: "Guest: Nicolas, co-founder of Poke" });
  expect(dotFor(before.days[14])).toBe(tones.guest.dot);

  const after = buildBoard([], { 15: shipped }, Date.parse("2026-11-20T18:00:00Z"));
  expect(after.days[14]).toMatchObject({ status: "shipped", guest: "Guest: Nicolas, co-founder of Poke" });
  expect(dotFor(after.days[14])).toBe(tones.shipped.dot);
  expect(dotFor({ ...after.days[14], status: "wrecked" })).toBe(tones.wrecked.dot);
  expect(after.days[13].guest).toBeUndefined();
});

test("a hackathon day takes no problem, and once it has run it's plain green like any other day", () => {
  const top = idea("stroke", 120);
  const next = idea("juggling", 8);
  const history = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [i + 1, { ...idea(`done-${i + 1}`, 0), buildTime: "4:40:00", appUrl: "#", recordingUrl: "#", shorts: [] }]));
  const board = buildBoard([top, next], history, Date.parse("2026-12-01T12:00:00Z"));

  expect(board.today).toBe(22);
  expect(board.days[21]).toMatchObject({ status: "hackathon", hackathon: "Hackathon: Bluehost AI Builder" });
  expect(board.days[21].idea).toBeUndefined();
  expect(board.days[22]).toMatchObject({ status: "queued", idea: { id: "stroke" } });
  expect(board.days[23]).toMatchObject({ status: "queued", idea: { id: "juggling" } });
  expect(dotFor(board.days[21])).toBe(tones.hackathon.dot);

  const shipped = buildBoard([top, next], { ...history, 22: { ...idea("bluehost", 0), buildTime: "3:00:00", appUrl: "#", recordingUrl: "#", shorts: [] } }, Date.parse("2026-12-01T18:00:00Z"));
  expect(shipped.days[21]).toMatchObject({ status: "shipped", hackathon: "Hackathon: Bluehost AI Builder" });
  expect(dotFor(shipped.days[21])).toBe(tones.shipped.dot);
});

test("Days 37 to 40 take the queue's ideas by money, and an extra app picked by the team ships without a problem in D1", () => {
  const funded = Array.from({ length: 40 }, (_, i) => idea(`idea-${i}`, 100 - i));
  const board = buildBoard(funded, {}, Date.parse("2026-11-05T12:00:00Z"));
  for (const day of [33, 37, 38, 39, 40]) expect(board.days[day - 1].status).toBe("queued");

  const extra = { ...idea("extra", 0), appUrl: "#", shorts: [], extra: true };
  const filled = buildBoard(funded, { 33: extra }, Date.parse("2026-12-16T12:00:00Z"));
  expect(filled.days[32]).toMatchObject({ status: "shipped", extra: true, idea: { id: "extra" } });
  expect(dotFor(filled.days[32])).toBe(tones.shipped.dot);
});

test("Day 37 takes the top funded idea once the days before it are set", () => {
  const history = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [i + 1, { ...idea(`done-${i + 1}`, 0), appUrl: "#", shorts: [] }]));
  const board = buildBoard([idea("second", 4), idea("top", 30)], history, Date.parse("2026-12-16T18:00:00Z"));
  expect(board.days[36]).toMatchObject({ status: "queued", rank: 1, idea: { id: "top" } });
});

test("an app built on another day shows the date it was really built", () => {
  const extra = { ...idea("extra", 0), buildTime: "4:40:00", appUrl: "#", recordingUrl: "#", shorts: [], builtOn: "2026-12-07" };
  const board = buildBoard([], { 40: extra, 39: { ...extra, id: "plain", builtOn: undefined } }, Date.parse("2026-12-08T12:00:00Z"));
  expect(board.days[39].date).toBe("Mon 7 Dec");
  expect(board.days[38].date).toBe("Thu 24 Dec");
});

test("a guest day built early is shipped before it comes round, never goes live, and shows the date it was built", () => {
  const early = { ...idea("early", 0), appUrl: "#", shorts: [], builtOn: "2026-12-17" };
  for (const now of ["2026-12-17T20:00:00Z", "2026-12-21T12:00:00Z", "2026-12-22T20:00:00Z"]) {
    const board = buildBoard([], { 36: early }, Date.parse(now));
    expect(board.days[35]).toMatchObject({ status: "shipped", early: true, date: "Thu 17 Dec", guest: "Guest: Nic, author of The Equity Estate" });
    expect(dotFor(board.days[35])).toBe(tones.shipped.dot);
  }
});
