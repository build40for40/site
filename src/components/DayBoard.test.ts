// @vitest-environment happy-dom
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import type { ShippedIdea } from "../data/days";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SET_ASIDE } from "../data/days";

const bodies = { registered: [] as string[], unregistered: [] as string[], dropped: [] as string[], hovers: new Map<string, number | { x: number; y: number } | null>() };

const physics = () => ({
  initializePhysics: () => ({
    registerBody: (id: string) => bodies.registered.push(id),
    unregisterBody: (id: string) => bodies.unregistered.push(id),
    drop: (id: string) => bodies.dropped.push(id),
    setBodyHover: (id: string, y: number | { x: number; y: number } | null) => bodies.hovers.set(id, y),
    bodyState: (id: string) => ({ shown: bodies.dropped.includes(id), angle: 0 }),
    nudge() {},
    refit() {},
    destroy() {},
  }),
});

// Every day but the guest days takes an idea before Day 1, so the rest of these 44 land in the pool, beside the disco ball.
const SLOTS = 40 - SET_ASIDE.size;
// The pool holds the overflow ideas and the disco ball.
const POOL_ITEMS = 44 - SLOTS + 1;
const idea = (i: number) => ({ id: `idea-${i}`, title: `Idea ${i}`, problem: `Problem number ${i}`, sponsors: i < SLOTS ? [{ name: "Anonymous", amount: 100 - i }] : [] });
const pages: Record<string, unknown> = {
  0: { ideas: Array.from({ length: 40 }, (_, i) => idea(i)), next: 40 },
  40: { ideas: Array.from({ length: 4 }, (_, i) => idea(40 + i)), next: null },
};

let reducedMotion = false;
let ranking = "classifier";
let outcome: { status: string; amount?: number; name?: string | null } = { status: "paid" };
const checkout = {
  startCheckout: vi.fn(async (body: unknown) => body),
  pay: vi.fn(async (open: () => Promise<unknown>) => (await open(), outcome)),
  confirmReturn: async () => {},
};
let wrapper: VueWrapper | undefined;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-29T12:00:00Z"));
  bodies.registered.length = 0;
  bodies.unregistered.length = 0;
  bodies.dropped.length = 0;
  bodies.hovers.clear();
  ranking = "classifier";
  vi.resetModules();
  vi.doMock("../pool/physics", physics);
  vi.doMock("./forms/checkout", () => checkout);
  checkout.startCheckout.mockClear();
  reducedMotion = false;
  localStorage.clear();
  vi.stubGlobal("fetch", async (url: string) => {
    const { pathname, searchParams } = new URL(url, "http://localhost");
    if (pathname === "/api/problems") return Response.json(pages[searchParams.get("offset")!]);
    if (pathname === "/api/pool/search") return Response.json({ ranking, matches: [{ id: "idea-40", score: 1 }, { id: "idea-3", score: 0.8 }, { id: "idea-41", score: 0.5 }, { id: "idea-42", score: 0.2 }] });
    return new Response("", { status: 404 });
  });
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") && reducedMotion, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private callback: IntersectionObserverCallback) {}
      observe() {
        this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      }
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe() {
        this.callback([{ contentRect: { width: 400, height: 300 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      disconnect() {}
    },
  );
});

afterEach(() => {
  wrapper?.unmount();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

async function board() {
  const { default: DayBoard } = await import("./DayBoard.vue");
  wrapper = mount(DayBoard, { props: { history: {}, builtAt: Date.now() }, attachTo: document.body });
  await vi.waitFor(() => expect(wrapper!.findAll("ul[aria-labelledby=pool-title] li")).toHaveLength(POOL_ITEMS), { timeout: 3000 });
  await flushPromises();
  return wrapper;
}

const pool = (w: VueWrapper) => w.find("ul[aria-labelledby=pool-title]");
const poolTitles = (w: VueWrapper) =>
  pool(w)
    .findAll("button:not([data-pool-ball=us])")
    .map((b) => b.attributes("aria-label")!.match(/: (.+),/)![1]);

describe("the problems pool", () => {
  test("shows every idea that didn't make the days, as bodies once it's on screen", async () => {
    const w = await board();
    expect(poolTitles(w)).toEqual(Array.from({ length: 44 - SLOTS }, (_, i) => `Idea ${SLOTS + i}`));
    await vi.waitFor(() => expect(bodies.registered).toHaveLength(POOL_ITEMS));
    expect(pool(w).classes()).toContain("absolute");
  });

  test("paying for an idea moves it into the days and bumps the last one into the pool", async () => {
    outcome = { status: "paid", amount: 140, name: "Ada" };
    const w = await board();
    await vi.waitFor(() => expect(bodies.registered).toHaveLength(POOL_ITEMS));
    w.findComponent({ name: "DayBox" }).vm.$emit("pick", `pool-idea-${SLOTS}`, 25);
    await flushPromises();
    await w.findAll("#day-box button").find((b) => b.text() === "$140")!.trigger("click");
    await w.find("#sponsor-button").trigger("click");
    await flushPromises();

    expect(checkout.startCheckout).toHaveBeenCalledWith({ amount: 14000, anonymous: false, problem: `idea-${SLOTS}` });
    expect(poolTitles(w)).not.toContain(`Idea ${SLOTS}`);
    expect(poolTitles(w)).toContain(`Idea ${SLOTS - 1}`);
    await vi.waitFor(() => expect(bodies.unregistered).toEqual([`idea-${SLOTS}`]));
    expect(bodies.registered.at(-1)).toBe(`idea-${SLOTS - 1}`);
  });

  test("closing checkout without paying leaves the idea where it was", async () => {
    outcome = { status: "closed" };
    const w = await board();
    w.findComponent({ name: "DayBox" }).vm.$emit("pick", `pool-idea-${SLOTS}`, 140);
    await flushPromises();
    await w.find("#sponsor-button").trigger("click");
    await flushPromises();
    expect(poolTitles(w)).toContain(`Idea ${SLOTS}`);
    expect(w.text()).not.toContain("Thank you");
  });

  test("custom sponsorship keeps its amount after closing checkout and can switch back to a preset", async () => {
    outcome = { status: "closed" };
    const w = await board();
    w.findComponent({ name: "DayBox" }).vm.$emit("pick", `pool-idea-${SLOTS}`, 40);
    await flushPromises();
    await w.findAll("#day-box button").find((b) => b.text() === "Custom")!.trigger("click");
    expect(document.activeElement).toBe(w.find("#sponsor-custom").element);
    expect(w.find("#day-box").text()).toContain("$4 minimum");
    expect(w.find("#sponsor-button").attributes("disabled")).toBeDefined();
    await w.find("#sponsor-custom").setValue("75.5");
    expect(w.find("#sponsor-button").attributes("disabled")).toBeDefined();
    await w.find("#sponsor-custom").setValue("75");
    await w.find("#sponsor-button").trigger("click");
    await flushPromises();
    expect(checkout.startCheckout).toHaveBeenLastCalledWith({ amount: 7500, anonymous: false, problem: `idea-${SLOTS}` });
    expect((w.find("#sponsor-custom").element as HTMLInputElement).value).toBe("75");
    await w.findAll("#day-box button").find((b) => b.text() === "$140")!.trigger("click");
    expect(w.find("#day-box").text()).not.toContain("$4 minimum");
    await w.find("#sponsor-button").trigger("click");
    await flushPromises();
    expect(checkout.startCheckout).toHaveBeenLastCalledWith({ amount: 14000, anonymous: false, problem: `idea-${SLOTS}` });
  });

  test("a problem sent from the join form lands in the pool straight away", async () => {
    const w = await board();
    const detail = { problem: "My nails chip the day after I paint them. Every time.", name: "Sam Carter", amount: 0, from: null };
    dispatchEvent(new CustomEvent("problem-sent", { detail }));
    await flushPromises();
    expect(poolTitles(w).at(-1)).toBe("My nails chip the day after I paint them");
  });

  test("a sponsored send slots in by amount, shifts the days after it along one, and spits the last one out into the pool", async () => {
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 88, height: 72 } as DOMRect);
    let landing!: () => void;
    const finished = new Promise<void>((resolve) => (landing = resolve));
    const animate =     vi.spyOn(Element.prototype, "animate").mockReturnValue({ finished } as unknown as Animation);
    const w = await board();
    await vi.waitFor(() => expect(bodies.registered).toHaveLength(POOL_ITEMS));
    const from = { left: 0, top: 0, width: 88, height: 72 };
    // Ideas fill the days in order, skipping guest and hackathon days. The send ties with the idea on the first of four
    // plain days in a row, so it lands on the next one and pushes the rest along.
    const ideaOn = (n: number) => n - 1 - [...SET_ASIDE].filter((d) => d < n).length;
    const at = Array.from({ length: 37 }, (_, i) => i + 1).find((d) => [d, d + 1, d + 2, d + 3].every((n) => !SET_ASIDE.has(n)))!;
    dispatchEvent(new CustomEvent("problem-sent", { detail: { problem: "My plant keeps dying.", name: "Sam Carter", amount: 100 - ideaOn(at), from } }));
    await flushPromises();

    const day = (n: number) => w.find(`[data-day-slot=day-${n}] button`).attributes("aria-label");
    expect(day(at)).toContain(`Idea ${ideaOn(at)}`);
    expect(day(at + 1)).toContain("My plant keeps dying");
    expect(day(at + 3)).toContain(`Idea ${ideaOn(at + 3) - 1}`);
    const lastSlot = Math.max(...Array.from({ length: 40 }, (_, i) => i + 1).filter((d) => !SET_ASIDE.has(d)));
    expect(day(lastSlot)).toContain(`Idea ${SLOTS - 2}`);
    expect(day(40)).toContain("held");
    expect(animate.mock.calls.filter(([frames]) => String((frames as Keyframe[])[0].translate).endsWith("px"))).toHaveLength(40 - (at + 2) + 1 - [...SET_ASIDE].filter((d) => d >= at + 2).length);

    const ghost = () => document.querySelector("[aria-hidden=true].z-40");
    expect(ghost()?.textContent).toContain(`Idea ${SLOTS - 1}`);
    expect(bodies.dropped).toEqual([]);
    landing();
    await vi.waitFor(() => expect(bodies.dropped).toEqual([`idea-${SLOTS - 1}`]), { timeout: 3000 });
    expect(ghost()).toBeNull();
    expect(poolTitles(w)).toContain(`Idea ${SLOTS - 1}`);
  });

  test("is laid out for physics from the start, with ideas hidden until they drop in", async () => {
    vi.doMock("../pool/physics", () => new Promise(() => {}));
    const w = await board();
    expect(pool(w).classes()).toContain("absolute");
    expect(pool(w).findAll("li").every((li) => li.classes().includes("opacity-0"))).toBe(true);
  });

  test("falls back to the plain grid when the physics engine won't load", async () => {
    vi.doMock("../pool/physics", () => Promise.reject(new Error("offline")));
    const w = await board();
    await vi.waitFor(() => expect(pool(w).classes()).toContain("flex-wrap"));
    expect(pool(w).find("li").classes()).not.toContain("opacity-0");
  });

  test("the disco ball opens Sponsor us, which sponsors the whole thing", async () => {
    outcome = { status: "paid", amount: 40, name: "Ada" };
    const w = await board();
    await vi.waitFor(() => expect(bodies.registered).toContain("us"));
    w.find("[data-pool-ball=us]").element.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    await vi.waitFor(() => expect(w.find("#day-box").text()).toContain("Sponsor us so Lawrence can feed his dog"));
    await w.find("#sponsor-button").trigger("click");
    await flushPromises();

    expect(checkout.startCheckout).toHaveBeenCalledWith({ amount: 4000, anonymous: false });
    await vi.waitFor(() => expect(w.find("#day-box").text()).toContain("You’re sponsor #1."));
  });

  test("reduced motion gets the plain grid", async () => {
    reducedMotion = true;
    const w = await board();
    expect(pool(w).classes()).toContain("flex-wrap");
    expect(bodies.registered).toHaveLength(0);
  });
});

describe("writing a problem in the join form", () => {
  async function write(text: string) {
    document.body.insertAdjacentHTML("beforeend", `<textarea id="join-problem"></textarea>`);
    const w = await board();
    await vi.waitFor(() => expect(bodies.registered).toHaveLength(POOL_ITEMS));
    const field = document.querySelector<HTMLTextAreaElement>("#join-problem")!;
    field.value = text;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    return { w, field };
  }

  test("floats similar unfunded ideas up by how alike they are, and clearing it drops them", async () => {
    const { w, field } = await write("My nails chip the day after I paint them");
    await vi.waitFor(() => expect(bodies.hovers.size).toBe(2), { timeout: 2000 });
    expect(bodies.hovers.get("idea-40")!).toBeLessThan(bodies.hovers.get("idea-41")!);
    expect(w.text()).toContain("2 unfunded problems look like yours");

    field.value = "";
    field.dispatchEvent(new Event("input", { bubbles: true }));
    await vi.waitFor(() => expect([...bodies.hovers.values()]).toEqual([null, null]));
  });

  test("when the classifier is out, floats the best word matches up without a percentage", async () => {
    ranking = "lexical";
    const { w } = await write("My nails chip the day after I paint them");
    await vi.waitFor(() => expect(bodies.hovers.size).toBe(2), { timeout: 2000 });
    expect(w.text()).toContain("2 unfunded problems share words with yours");
    expect(w.find("ul[aria-labelledby=pool-title]").text()).not.toContain("%");
  });
});

test("Browse throws the days into the pool, docks a page of problems beside the list, opens one from its ball, and picking it puts them back", async () => {
  document.body.insertAdjacentHTML("beforeend", `<a href="#browse">Browse</a>`);
  const w = await board();
  await vi.waitFor(() => expect(bodies.registered).toHaveLength(POOL_ITEMS));
  document.querySelector<HTMLAnchorElement>("a[href='#browse']")!.click();
  await vi.waitFor(() => expect(bodies.dropped.filter((id) => id.startsWith("day-"))).toHaveLength(SLOTS), { timeout: 2000 });
  expect(bodies.dropped).not.toContain("day-15");
  expect(w.find("ul[aria-label='The 40 days']").isVisible()).toBe(false);

  const docked = () => [...bodies.hovers].flatMap(([id, at]) => (at && typeof at === "object" ? [id] : []));
  await vi.waitFor(() => expect(docked()).toHaveLength(8));
  expect(w.find("#browse").text()).toContain("44 problems, newest first");

  await w.find("#browse-search").setValue("nails chipping");
  await vi.waitFor(() => expect(w.findAll("#browse [data-row]")).toHaveLength(3), { timeout: 2000 });
  await vi.waitFor(() => expect(docked().toSorted()).toEqual(["day-4", "idea-40", "idea-41"]));

  w.find("[data-pool-ball='idea-41']").element.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
  await vi.waitFor(() => expect(w.find("#browse h3").text()).toBe("Idea 41"));
  await vi.waitFor(() => expect(docked()).toEqual(["idea-41"]));
  expect(bodies.hovers.get("idea-40")).toBeNull();

  await w.findAll("#browse button").find((b) => b.text() === "Sponsor it")!.trigger("click");
  await vi.waitFor(() => expect(w.find("#browse").exists()).toBe(false));
  await vi.waitFor(() => expect(w.find("#day-box").text()).toContain("Idea 41"));
  expect(bodies.unregistered.filter((id) => id.startsWith("day-"))).toHaveLength(SLOTS);
  expect([...bodies.hovers.values()].every((y) => y === null)).toBe(true);
});

test("the clock ticking doesn't re-render Browse, so an open category picker stays open", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval"] });
  document.body.insertAdjacentHTML("beforeend", `<a href="#browse">Browse</a>`);
  const w = await board();
  document.querySelector<HTMLAnchorElement>("a[href='#browse']")!.click();
  await vi.waitFor(() => expect(w.find("#browse").exists()).toBe(true), { timeout: 2000 });
  const panel = w.findComponent({ name: "BrowsePanel" });
  const { ideas, statuses } = panel.props();

  vi.advanceTimersByTime(3000);
  await flushPromises();
  expect(panel.props("ideas")).toBe(ideas);
  expect(panel.props("statuses")).toBe(statuses);
});

test("shipped days don't re-render Browse on each tick either", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval"] });
  vi.setSystemTime(new Date("2026-11-04T12:00:00Z"));
  document.body.insertAdjacentHTML("beforeend", `<a href="#browse">Browse</a>`);
  const shipped: ShippedIdea = { id: "shipped-1", title: "Shipped", problem: "A shipped problem", sponsors: [], buildTime: "6h", appUrl: "https://example.com", recordingUrl: "https://example.com/recording" };
  const { default: DayBoard } = await import("./DayBoard.vue");
  const w = (wrapper = mount(DayBoard, { props: { history: { 1: shipped }, builtAt: Date.now() }, attachTo: document.body }));
  await flushPromises();
  document.querySelector<HTMLAnchorElement>("a[href='#browse']")!.click();
  await vi.waitFor(() => expect(w.find("#browse").exists()).toBe(true), { timeout: 2000 });
  const panel = w.findComponent({ name: "BrowsePanel" });
  const ideas = panel.props("ideas");
  expect(ideas.map((i: { id: string }) => i.id)).toContain("shipped-1");

  vi.advanceTimersByTime(3000);
  await flushPromises();
  expect(panel.props("ideas")).toBe(ideas);
});
