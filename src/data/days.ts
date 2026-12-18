import type { Brand } from "./brands";
import { START, TOTAL_DAYS, UK_TZ } from "./site";

export { SPONSOR_AMOUNTS } from "./site";

export interface Sponsor {
  name: string;
  amount: number;
  group?: string;
}

export interface Idea {
  id: string;
  title: string;
  problem: string;
  owner?: string;
  sponsors: Sponsor[];
  seed?: string;
  submittedAt?: string;
  categories?: string[];
  // Every payment with when it landed, so a day's pick can be frozen at its 10:00 start.
  paid?: { at: string; amount: number }[];
}

export interface Short {
  title: string;
  platform: Brand;
  url: string;
}

export interface ShippedIdea extends Idea {
  buildTime?: string;
  // For an extra build that took a later day: the date it was really built, as YYYY-MM-DD. The box shows it instead of the day's own date,
  // and the day counts as shipped straight away rather than waiting for its turn.
  builtOn?: string;
  appUrl: string;
  // Only a candy cane or early day can go without one, since its app may not have had a stream of its own.
  recordingUrl?: string;
  postUrl?: string;
  screenshot?: string;
  // A short product walkthrough, separate from the full build recording.
  demoUrl?: string;
  demoPoster?: string;
  // A frame from the day's stream, behind "Watch the full build".
  still?: string;
  shorts: Short[];
  // True for a day that ran out of clock without shipping. It keeps its box, recording and write-up, but shows as Shipwrecked.
  wrecked?: boolean;
}

export type DayStatus = "shipped" | "wrecked" | "live" | "queued" | "guest" | "hackathon" | "held" | "open";

export interface Day {
  key: string;
  day: number;
  date: string;
  status: DayStatus;
  idea?: Idea | ShippedIdea;
  rank?: number;
  sponsors?: Sponsor[];
  // Set on every guest day, before and after it runs, so a shipped guest day still looks like one.
  guest?: string;
  // The same for a hackathon day.
  hackathon?: string;
  // The same for a candy cane day.
  cane?: boolean;
  // Set when the app shipped before the day came round, so it never goes live.
  early?: boolean;
}

export interface PoolIdea {
  key: string;
  idea: Idea;
}

export type Phase = "before" | "live" | "after";

// Each guest day and who the guest is, in a few words. The problem itself stays secret until 10:00.
// An empty role shows plain "Guest day" until we know who's coming.
export const GUEST_ROLES: Record<number, string> = { 15: "Nicolas, co-founder of Poke", 20: "Jonathan, Sunbaba CEO", 25: "Anastasia, Branding Expert", 27: "Liz, UCL PhD Admissions Director", 28: "Kiran, Business Transformation Leader", 30: "Ghita, Enterprise AI Expert", 31: "", 34: "Nic, author of The Equity Estate", 35: "Arnaud, General Partner at OVNI Capital", 36: "Nic, author of The Equity Estate" };
export const GUEST_DAYS = new Set(Object.keys(GUEST_ROLES).map(Number));
export const guestTitle = (day = 0) => (GUEST_ROLES[day] ? `Guest: ${GUEST_ROLES[day]}` : "Guest day");

export interface Hackathon {
  name: string;
  where: string;
  // A photo from the day, shown behind the panel until the app ships.
  image?: string;
  imageAlt?: string;
  // One string per paragraph.
  story: string[];
  rules: string[];
}

// Days we gave up to a hackathon we found out about that morning. Like guest days, they take no idea from the queue,
// so the day's locked problem moves to the next day instead of sinking.
export const HACKATHONS: Record<number, Hackathon> = {
  22: {
    name: "Bluehost AI Builder",
    where: "Plexal, Here East",
    image: "/stills/day-22.webp",
    imageAlt: "The hackathon rules on the big screen at Plexal: start fresh, build on Bluehost, help a small business, show what you built.",
    story: [
      "Plot twist. At 9:06, we found out about a 3 hour hackathon across town, like way across town in Stratford, building something brand new on Bluehost’s AI Builder for a real small business.",
      "Arriving late, we had under 3 hours on the clock with £7,500 up for grabs. Only Samira and Lawrence were allowed to participate, both came in as finalists, but didn’t win. They have 18 more days to practice and get better.",
    ],
    rules: [
      "3 hours on the clock. Entries close at 1:30pm UK.",
      "Built from scratch today, on Bluehost AI Builder.",
      "It has to help a real small business.",
      "Finalists at 3:30pm, demos and awards at 4:30pm.",
    ],
  },
};
export const HACKATHON_DAYS = new Set(Object.keys(HACKATHONS).map(Number));
export const hackathonTitle = (day = 0) => (HACKATHONS[day] ? `Hackathon: ${HACKATHONS[day].name}` : "Hackathon");
// Christmas week (23 to 25 December), plus Wed 16 December (Day 33), is held back as candy canes. We build extra apps on earlier days to cover it, and
// each one that ships takes a held day from the back (40, then 39 and so on) by getting an entry in `history`.
// Until then nobody can sponsor or submit into them.
export const HELD_DAYS = new Set([33, 38, 39, 40]);
export const heldTitle = "Candy cane";
// Days left blank on purpose: they take no idea from the queue and show as up for grabs until something ships in them.
export const EMPTY_DAYS = new Set<number>();
// Guest, hackathon, held and empty days never take an idea from the queue.
export const SET_ASIDE = new Set([...GUEST_DAYS, ...HACKATHON_DAYS, ...HELD_DAYS, ...EMPTY_DAYS]);
export const DEFAULT_AMOUNT = 40;

const DAY_MS = 86_400_000;
// The stream runs from 10:00 to a fixed 16:40 UK (6:40 after the start), not a timer, so lunch and breaks come out of the same window.
export const BUILD_MS = (6 * 60 + 40) * 60_000;
const startMs = Date.parse(START);

export const dayStart = (day: number) => startMs + (Math.floor((day - 1) / 5) * 7 + ((day - 1) % 5)) * DAY_MS;

const ukDate = (ms: number, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: UK_TZ, ...opts }).format(ms);
export const dayDate = (day: number) => ukDate(dayStart(day), { weekday: "short", day: "numeric", month: "short" });
const calendarDay = (ms: number) => ukDate(ms, { year: "numeric", month: "2-digit", day: "2-digit" });

export const raised = (idea: Idea) => idea.sponsors.reduce((sum, s) => sum + s.amount, 0);
// What an idea had raised by a moment. Without payment times every sponsor counts.
export const raisedBy = (idea: Idea, ms: number) =>
  idea.paid ? idea.paid.reduce((sum, p) => sum + (Date.parse(p.at) < ms ? p.amount : 0), 0) : raised(idea);
const byFunding = (money: (idea: Idea) => number) => (a: Idea, b: Idea) => money(b) - money(a) || (a.submittedAt ?? "").localeCompare(b.submittedAt ?? "");

export function clock(now: number): { today: number; phase: Phase; isToday: boolean } {
  const days = Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1);
  const same = days.find((day) => calendarDay(dayStart(day)) === calendarDay(now));
  if (same) {
    const start = dayStart(same);
    const phase = now < start ? "before" : now < start + BUILD_MS ? "live" : "after";
    return { today: same, phase, isToday: true };
  }
  const next = days.find((day) => dayStart(day) > now);
  return next ? { today: next, phase: "before", isToday: false } : { today: TOTAL_DAYS, phase: "after", isToday: false };
}

const NO_SPONSORS: Sponsor[] = [];

export function buildBoard(ideas: Idea[], history: Record<number, ShippedIdea>, now: number, guestSponsors: Record<number, Sponsor[]> = {}) {
  const { today, phase, isToday } = clock(now);
  const started = (day: number) => day < today || (day === today && phase !== "before");
  // Only ideas with money behind them get a day, the most first and the oldest first on a tie. Everything at $0 waits
  // in the pool, after any funded overflow.
  const loaded = new Map(ideas.map((idea) => [idea.id, idea]));
  const shipped = new Set(Object.values(history).map((idea) => idea.id));
  const waiting = ideas.filter((idea) => !shipped.has(idea.id));
  // A day locks at 10:00: a started day without history takes the top idea by what was paid before its start, so a
  // sponsor arriving mid-build only reshuffles the days still to come.
  const locked = new Map<number, Idea>();
  for (let day = 1; day <= TOTAL_DAYS; day++) {
    if (SET_ASIDE.has(day) || !started(day) || history[day]) continue;
    const taken = new Set([...locked.values()].map((idea) => idea.id));
    const start = dayStart(day);
    const pick = waiting.filter((idea) => !taken.has(idea.id) && raisedBy(idea, start) > 0).toSorted(byFunding((idea) => raisedBy(idea, start)))[0];
    if (pick) locked.set(day, pick);
  }
  const lockedIds = new Set([...locked.values()].map((idea) => idea.id));
  const ranked = waiting.filter((idea) => !lockedIds.has(idea.id) && raised(idea) > 0).toSorted(byFunding(raised));
  const unfunded = waiting.filter((idea) => !lockedIds.has(idea.id) && raised(idea) === 0);
  const days: Day[] = [];
  let next = 0;
  let rank = 0;

  for (let day = 1; day <= TOTAL_DAYS; day++) {
    const guest = GUEST_DAYS.has(day);
    const hackathon = HACKATHON_DAYS.has(day);
    const early = Boolean(history[day]?.builtOn);
    const done = Boolean(history[day]) && (started(day) || early);
    const base = {
      key: `day-${day}`,
      day,
      date: history[day]?.builtOn ? ukDate(Date.parse(`${history[day].builtOn}T12:00:00Z`), { weekday: "short", day: "numeric", month: "short" }) : dayDate(day),
      ...(guest ? { guest: guestTitle(day) } : {}),
      ...(hackathon ? { hackathon: hackathonTitle(day) } : {}),
      ...(HELD_DAYS.has(day) ? { cane: true } : {}),
      ...(early ? { early } : {}),
    };
    if (HELD_DAYS.has(day) && !history[day]) {
      days.push({ ...base, status: "held" });
    } else if (EMPTY_DAYS.has(day) && !done) {
      days.push({ ...base, status: "open" });
    } else if (guest && !done) {
      days.push({ ...base, status: "guest", sponsors: guestSponsors[day] ?? NO_SPONSORS });
    } else if (hackathon && !done) {
      days.push({ ...base, status: "hackathon" });
    } else if (started(day) || done || HELD_DAYS.has(day)) {
      const shipped = history[day];
      // The title in history wins over the one from D1, so a shipped day can be retitled without touching the submission.
      const idea = shipped ? { ...shipped, ...(guest ? { sponsors: guestSponsors[day] ?? NO_SPONSORS } : loaded.get(shipped.id)), title: shipped.title } : locked.get(day);
      // A candy cane or early day's app is already built by the time it gets its entry, so it never goes live.
      const status = day === today && phase === "live" && !HELD_DAYS.has(day) && !early ? "live" : history[day]?.wrecked ? "wrecked" : "shipped";
      days.push(idea ? { ...base, status, idea } : { ...base, status: "open" });
    } else if (next < ranked.length) {
      days.push({ ...base, status: "queued", idea: ranked[next++], rank: ++rank });
    } else {
      days.push({ ...base, status: "open" });
    }
  }

  const pool: PoolIdea[] = [...ranked.slice(next), ...unfunded].map((idea) => ({ key: `pool-${idea.id}`, idea }));
  return { today, phase, isToday, days, pool };
}

export const history: Record<number, ShippedIdea> = {
  1: {
    id: "708b9fc7-f16c-4d31-b542-eadb1ede7350",
    title: "Unknown birth time",
    problem: "I want to know what time i was born on my birthday to get an accurate astrology reading",
    owner: "Samira",
    sponsors: [{ name: "Samira", amount: 104 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/joyo/",
    recordingUrl: "https://www.youtube.com/watch?v=KA8ltrIe1Lk",
    postUrl: "https://build40for40.substack.com/p/we-spent-104-to-find-out-what-time",
    screenshot: "/screenshots/joyo.webp",
    still: "/stills/day-01.webp",
    shorts: [{ title: "Can you find what time you were born using astrology?", platform: "youtube", url: "https://www.youtube.com/shorts/F3FZkOdvFHc" }],
  },
  2: {
    id: "08b686ea-ed39-441f-9f21-d3b82dbd2f86",
    title: "Learning games from scratch",
    problem: "I want to play video games, but I never learned how. I’d love to play games like Fortnite with my family, but almost everything designed to help assumes I already understand how modern games work.",
    owner: "JaneZee",
    sponsors: [{ name: "JaneZee", amount: 104 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/sidekick/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/sidekick.webp",
    still: "/stills/day-02.webp",
    shorts: [{ title: "Twitch challenged us to build a tool to make gaming more accessible for women", platform: "youtube", url: "https://www.youtube.com/shorts/nLoslaN7rog" }],
  },
  3: {
    id: "061c4947-8b2e-4a55-a628-12b3e843fdef",
    title: "Hard to know which brands are ethical",
    problem: "Christmas is the busiest shopping period of the year, but it's hard to know which brands have actually been good all year. Nobody has time to research every company behind the toys and gifts on their list.",
    owner: "Santa",
    sponsors: [{ name: "Santa", amount: 105 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/naughty-list/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/naughty-list.jpg",
    still: "/stills/day-03.webp",
    shorts: [{ title: "Santa paid us $105 to find out which brands were on the naughty list", platform: "youtube", url: "https://www.youtube.com/shorts/Whn0ejL9Rfs" }],
  },
  4: {
    id: "d9cbe60b-9d63-4fb8-8b2e-9760323f7b5a",
    title: "Cold outreach to founders",
    problem: "Building a business is deeply personal, and when it comes to succession, founders don't want cold outreach from strangers: they want a trusted partner who understands their life’s work.",
    owner: "Aqil",
    sponsors: [{ name: "Aqil", amount: 104 }, { name: "Rohan", amount: 40 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/synergy/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/synergy.webp",
    still: "/stills/day-04.webp",
    shorts: [{ title: "How to get acquired by Private Equity", platform: "youtube", url: "https://www.youtube.com/shorts/e5QekR32v0w" }],
  },
  5: {
    id: "6fab6179-d296-4b82-8b62-9d007728fc0f",
    title: "Recipes stuck on Instagram",
    problem: "I have thousands of recipes saved on Instagram that I always want to try, but I forget because I don’t want to be on Instagram all the time, especially when cooking.",
    owner: "Mac",
    sponsors: [{ name: "Anonymous", amount: 80 }, { name: "Rohan", amount: 8 }],
    buildTime: "4:40:00",
    wrecked: true,
    appUrl: "https://build40for40.com/sous/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/sous.webp",
    shorts: [{ title: "Did we create the world's greatest recipe app?", platform: "youtube", url: "https://www.youtube.com/shorts/qwL6EUNxmhc" }],
  },
  6: {
    id: "160bacac-038f-45fc-acbe-52b000cf46a4",
    title: "Repurposing writing into content",
    problem: "I want to turn my Substack posts and a book that I have written into a content engine for marketing. Breaking it up into social media scripts and content that I can use - no hallucination.",
    owner: "Kate",
    sponsors: [{ name: "Kate", amount: 80 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/hookr/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    postUrl: "https://build40for40.substack.com/p/lets-get-you-out-of-my-saves-and",
    screenshot: "/screenshots/hookr.webp",
    shorts: [],
  },
  7: {
    id: "8940df5f-c822-4335-bae4-410931e1eb04",
    title: "Screen-free kids' activities",
    problem: "Have a bot that is able to generate easy set up, no screen activities to entertain kids (pick age) for up to 1hr. Either indoor / outdoor.",
    owner: "Anastasia",
    sponsors: [{ name: "Anonymous", amount: 40 }, { name: "Rohan", amount: 4 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/poppy/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    postUrl: "https://build40for40.substack.com/p/whats-your-sleeping-beauty-game",
    screenshot: "/screenshots/poppy.webp",
    shorts: [],
  },
  8: {
    id: "e5d2dfc8-5b99-45d3-889d-2c9808116dd7",
    title: "Sudden mass layoffs",
    problem: "Yesterday, while we were building Poppy, my wife called me unexpectedly. The entire company of Fortis Games shut down and the reports say 440 people will lose their jobs. How can we help?",
    owner: "Lawrence",
    sponsors: [{ name: "Lawrence", amount: 45 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/handup/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/handup.webp",
    shorts: [],
  },
  9: {
    id: "2206072d-6a72-4d5d-837a-4e596cb434f1",
    title: "Deciding what to wear",
    problem: "i want a clueless wardrobe app that tells me what to wear from my cupboard.",
    owner: "Samira",
    sponsors: [{ name: "Samira", amount: 4 }, { name: "Anonymous", amount: 40 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/nerds-of-fashion/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/nerds-of-fashion.webp",
    shorts: [],
  },
  10: {
    id: "0373b0dc-b0a1-4866-9cb6-dd59c84aa72d",
    title: "Chipped nails",
    problem: "My nails are always chipped",
    owner: "Maia",
    sponsors: [{ name: "Anonymous", amount: 40 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/chipped/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/chipped.webp",
    shorts: [],
  },
  11: {
    id: "f3c1e2b6-318e-47a1-afa3-6cafd09c3e27",
    title: "Finding kids' Christmas gifts",
    problem: "How do my (screen free) kids discover things they want for christmas without an argos catalogue / physical toy shop (thats not full of total plastic cr@p)",
    owner: "Maia",
    sponsors: [{ name: "Maia", amount: 40 }],
    buildTime: "4:40:00",
    wrecked: true,
    appUrl: "https://build40for40.com/glisten/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/glisten.webp",
    shorts: [],
  },
  12: {
    id: "23804103-e3e8-4f47-bf9d-a6de2e5e8d23",
    title: "Imagining a hopeful AI future",
    problem: "Feel optimistic and inspired about the world we are creating with the use of Ai.",
    owner: "Samira",
    sponsors: [{ name: "Samira", amount: 40 }],
    buildTime: "4:40:00",
    wrecked: true,
    appUrl: "https://build40for40.com/feel-good/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/feel-good.webp",
    shorts: [],
  },
  13: {
    id: "61cab0c1-040b-45ed-8374-5421449421d2",
    title: "Scattered AI chats everywhere",
    problem: "I have a lot of random questions I ask AI throughout the day and accumulate lots of side chats, which then feels like another thing to organise.",
    owner: "Ritika",
    sponsors: [{ name: "Ritika", amount: 40 }],
    buildTime: "4:40:00",
    wrecked: true,
    appUrl: "https://build40for40.com/dumpling/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/dumpling.webp",
    shorts: [],
  },
  14: {
    "id": "45c47875-ed0a-4cf1-bd02-b4c78d462af2",
    "title": "Unbilled seamstress hours",
    "problem": "An atelier handling made-to-order garments and high-value alterations has no tech-automated system to track, manage and invoice work. Orders, seamstress hours and client billing are done manually, so time is lost, hours go unbilled, and payroll is error-prone. Need a system to easily track per-garment orders with photos and descriptions; time-based client invoicing at an hourly rate (optional fixed-price rounding); assign garments to different seamstresses; seamstresses log time and photos; monthly timesheets for hourly pay.",
    "owner": "Alex",
    "sponsors": [
        {
            "name": "Alex",
            "amount": 40
        }
    ],
    "buildTime": "4:40:00",
    "appUrl": "https://build40for40.com/seamless/",
    "recordingUrl": "https://www.twitch.tv/build40for40",
    "screenshot": "/screenshots/seamless.webp",
    "demoUrl": "/seamless/demo.mp4?v=elevenlabs-1",
    "demoPoster": "/seamless/demo-poster.jpg?v=elevenlabs-1",
    "shorts": []
},
  15: {
    id: "guest-day-15",
    title: "Agency briefs full of holes",
    problem: "An agency and a client shake on a pitch, then find out what they never agreed once the budget is spent. Early plans are full of holes, and the blind spots only show up when they're expensive to fix.",
    sponsors: [],
    buildTime: "4:40:00",
    appUrl: "https://a-line.build40for40.com/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/a-line.webp",
    shorts: [],
  },
  16: {
    id: "ed4a1991-068f-42ad-a07d-456966f28a79",
    title: "Ultra processed food guilt",
    problem: "When food shopping or ordering groceries online, I am always aware of trying to cut down on ultra processed foods, and added ingredients that can be avoided. I want my food shop, either online or in person, to be audited to show which foods are highly processed, what alternatives I can buy, how local is the product, and ideally link to a meal plan to meet nutritional goals.",
    owner: "Ritika",
    sponsors: [{ name: "Anonymous", amount: 40 }],
    buildTime: "4:40:00",
    wrecked: true,
    appUrl: "https://build40for40.com/seasoned/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/seasoned.webp",
    shorts: [],
  },
  17: {
    id: "be26f992-d88f-481f-adad-56576ea1c9b1",
    title: "Buried neighbourhood favour requests",
    problem: "Parents and neighbours coordinate small, urgent favours (late pickup, strike day kid care, parcel collection, party RSVPs) through scattered WhatsApp chains. Requests get buried, nobody knows who's responding, and it takes several messages to settle one thing.",
    owner: "Anastasia",
    sponsors: [{ name: "Anastasia", amount: 30 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/lantern/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/lantern.webp",
    shorts: [],
  },
  18: {
    id: "ce547aae-d850-4aaf-967c-32cf650d3c9e",
    title: "Ranking creator influence globally",
    problem: "I want to build a global FTSE 100 for content creators: a live intelligence and ranking platform that identifies and tracks the world's most influential digital personalities across all major social media platforms.",
    owner: "Nicole",
    sponsors: [{ name: "Nicole", amount: 20 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/crossover/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/crossover.webp",
    shorts: [],
  },
  19: {
    id: "460a1b87-c9a9-4d83-a88a-67c21f7412e6",
    title: "Gratitude stays unsaid",
    problem: "We live in the most connected time in the history of the world and yet we live in the loneliest at the same time. Each year, we only give ourselves one dedicated day to tell our family and friends what we are grateful for.",
    owner: "The",
    sponsors: [{ name: "The", amount: 15 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/gobbler/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/gobbler.webp",
    shorts: [],
  },
  20: {
    id: "guest-day-20",
    title: "Find the contacts worth a personal message",
    problem: "Sunbaba's database holds about 6,000 contacts, and most have gone stale: bounced emails, changed jobs, companies that no longer exist. Somewhere in there are the few hundred people still worth a personal, story-led message, and finding them means sifting through a lot of noise.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "https://build40for40.com/ember/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/ember.webp",
    shorts: [],
  },
  21: {
    id: "750611df-55e7-41c8-9a2d-f72e26ceefd0",
    title: "Forgetting urgent tasks with ADHD",
    problem: "My wife regularly forgets to refuel her car, and has run out of fuel more than five times, needing rescue from the police and road services. She was recently diagnosed with ADHD. Is there an effective, tech friendly way to remind her, that could help with other forgotten tasks too?",
    owner: "Alex",
    sponsors: [{ name: "Anonymous", amount: 14 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/spectrum/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/spectrum.webp",
    shorts: [],
  },
  23: {
    id: "6e54a5af-b9bc-4f5d-ac73-8e5eb05d0b01",
    title: "Daily life after stroke",
    problem: "People recovering from stroke or brain injury (attention, memory and sequencing difficulties) moving to supported independent living need help holding daily life together. Build an open-source, modular companion app for iPad/iPhone: a very simple one-task-at-a-time user view plus an admin view for family/carers.",
    owner: "as",
    sponsors: [{ name: "Alex", amount: 10 }],
    appUrl: "https://build40for40.com/tick/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/tick.webp",
    shorts: [],
  },
  24: {
    id: "5e9c27e5-c6d8-4029-8edd-a09dbc1b47b8",
    title: "Juggling training and nutrition",
    problem: "Managing peak performance across the gym, tennis court, and kitchen currently feels like a chore of manual tracking and fragmented plans. I want to solve this with a completely frictionless, voice-first AI coach I can simply talk to on the fly.",
    owner: "Aqil",
    sponsors: [{ name: "Aqil", amount: 4 }, { name: "Anonymous", amount: 4 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/encorexl/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/encore40.webp",
    shorts: [],
  },
  25: {
    id: "guest-day-25",
    title: "Meetings Suck",
    problem: "Meetings run long and they drift off topic. Pineapple solves that.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "https://build40for40.com/pineapple/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/pineapple.png",
    shorts: [],
  },
  26: {
    id: "3d74967b-37c1-4361-8490-e830693fd348",
    title: "Rusty mental maths",
    problem: "I used to be able to do quick mental maths and was pretty decent at it. Like every skill it has atrophied and now I can mostly do only the most basic calculations like when you receive a bill and have to split it 3 ways.",
    owner: "Ben",
    sponsors: [{ name: "Anonymous", amount: 4 }, { name: "Anonymous", amount: 4 }],
    buildTime: "4:40:00",
    appUrl: "https://build40for40.com/day26/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/day26.webp",
    shorts: [],
  },
  27: {
    id: "guest-day-27",
    title: "Anonymizing PhD Candidate Applications",
    problem: "UCL's doctoral school reviews PhD applications blind, to create a fairer application process reducing bias. However, sometimes applicant references may accidentally include revealing personal information such as gender, ethnic, or other personal information that may bias an academic adjudicator. Because they receive thousands of applications each year, UCL's administration team wanted a more efficient way to review, mark, and redact any potential biases. So we created Clara.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "https://build40for40.com/day27/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/clara.webp",
    shorts: [],
    wrecked: true,
  },
  28: {
    id: "guest-day-28",
    title: "Help teams learn AI",
    problem: "The C-Suite want the entire company to become AI-enabled. My teams all want to learn AI skills. Both sides want the same thing, but nobody has the time with the amount of meetings we have and knowing where to start. Even if a few team members do start to use AI, if the rest of the team isn't learning alongside them, there won't be AI adoption. Our guest Kiran wanted to create something that teams could enjoy using together, not a mandate from the top. We built a party game for four colleagues around one big screen, with each game teaching a team one core AI concept from better prompting to building MCP servers. It's all wrapped up inside a \"Lemmings\" style game, where the better the team does, the stronger the bridge for our fun AI characters (Clawd, Clippy and friends) to cross over towards their IPO at the NYSE.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "https://build40for40.com/day28/play/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/day28-bridge.webp",
    shorts: [],
  },
  29: {
    id: "d561f04a-aeea-430a-9b1e-593e3b96661b",
    title: "Measuring ad success",
    problem: "Back in my day, measuring advertising effectiveness was number of gins you could throw back before taking a lady home. Then this knucklehead Harry Crane comes in telling us about TV, and buying media. You guys produce a lot, how do you measure success?",
    owner: "The",
    sponsors: [{ name: "Don", amount: 5 }, { name: "Margaret Padilla", amount: 40 }],
    appUrl: "https://build40for40.com/day29/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/day29.webp",
    shorts: [],
  },
  30: {
    id: "guest-day-30",
    title: "Creators who never get round to filming",
    problem: "Creators with 10k to 250k followers are running a side hustle on top of a day job: brand deals, shooting and editing, all without a team. The ideas are there. Knowing what to film, and remembering to actually film it, is where it falls apart, and the templates in editing apps are made by people who don't make content. So we're building an assistant director in your pocket: a phone app that turns proven short-video formats (day in the life, voice over, talking head) into a shot list, nudges you through the day to grab each clip, and stitches them into a finished video.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "https://build40for40.com/day30/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/day30.webp",
    shorts: [],
  },
  31: {
    id: "guest-day-31",
    title: "Beauty routines without the comparison spiral",
    problem: "Wanting to look and feel good shouldn't mean getting pulled into comparison culture, shifting beauty standards or tutorials that were never made for you. We want beauty to come from empowerment, not fear, whether that means trying a new look, reframing how you see yourself, or knowing what to try before jumping to injectables. So we're starting with a mirror on the wall in your browser: a daily camera check-in and photo journal paired with a simple routine to-do list, built to course-correct over time without turning into an obsession.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "https://build40for40.com/day31/",
    recordingUrl: "https://www.twitch.tv/build40for40",
    screenshot: "/screenshots/day31.webp",
    shorts: [],
    wrecked: true,
  },
  33: {
    id: "candy-cane-day-33",
    title: "Who buzzed first?",
    problem: "The Companion, a sci-fi fan community, runs a team quiz over a video call. They ask the fans, then teams guess what the fans said. With everyone at home, nobody can tell who buzzed first or who's on which team. So we built Fan Feud: a game show on a shared big screen, a remote for the host, and a fair buzzer on every phone.",
    owner: "The Companion",
    sponsors: [],
    appUrl: "https://build40for40.com/feud/",
    screenshot: "/screenshots/feud.webp",
    shorts: [],
  },
  34: {
    id: "guest-day-34",
    title: "The best bits of your group chat scroll away",
    problem: "A group chat holds a year of in-jokes, near misses and plans that never happened, then it all scrolls away. So we're building Wrapsody. Share a WhatsApp chat in and it comes back as a story, Spotify Wrapped style: daft numbers, real quotes, and who still hasn't brought the bread. Then you send it back to the group that wrote it. It started the morning as a pun engine called Pundora, so one or two puns got through. You said it. We wrapped it.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "",
    recordingUrl: "https://www.twitch.tv/build40for40",
    shorts: [],
  },
  35: {
    id: "guest-day-35",
    title: "Great podcasts that nobody hears",
    problem: "A VC fund makes a whole network of podcasts with great guests and better conversations, then the episodes mostly sit there. The files live in five different places, posting happens when somebody remembers, and the best clips get one outing before they're forgotten. Distribution is most of the game, and the top 10% of what you've already made is worth sweating far harder than the next new thing. So we're building a brain for your content: one place that knows everything you've made and where it's been, plus the people who'd happily shout about it. Today we build the brain, and the agents that do the shouting come next.",
    sponsors: [],
    buildTime: "6:40:00",
    appUrl: "",
    recordingUrl: "https://www.twitch.tv/build40for40",
    shorts: [],
  },
  36: {
    id: "guest-day-36",
    title: "Meetings take hours. Puns take minutes.",
    problem: "Most meetings are forgotten by lunchtime, and half the room was only nodding. A pun fixes both. It's the bit everyone repeats afterwards, and you can't make a good one unless you heard what was said and got what it meant. A groan is proof that somebody was listening. So we built Pundora, a box that sits in on your meeting, listens, and bursts open when it's got one. At the end you get the notes, a pep talk and one last pun to go home with. You said it. We made it punderful.",
    sponsors: [],
    builtOn: "2026-12-17",
    appUrl: "https://pundora.com/",
    screenshot: "/screenshots/pundora.webp",
    shorts: [],
  },
};

export const pad = (n: number) => String(n).padStart(2, "0");

export function countdownParts(ms: number): [number, string][] {
  const s = Math.max(0, Math.floor(ms / 1000));
  const parts: [number, string][] = [[Math.floor(s / 3600) % 24, "h"], [Math.floor(s / 60) % 60, "m"], [s % 60, "s"]];
  return s >= 86_400 ? [[Math.floor(s / 86_400), "d"], ...parts] : parts;
}

export const countdown = (ms: number) => countdownParts(ms).map(([value, unit]) => `${pad(value)}${unit}`).join(" ");

export function mergedSponsors(sponsors: Sponsor[]) {
  const rows: Sponsor[] = [];
  const named = new Map<string, Sponsor>();
  for (const sponsor of sponsors) {
    const previous = sponsor.name !== "Anonymous" && sponsor.group ? named.get(sponsor.group) : undefined;
    if (previous) previous.amount += sponsor.amount;
    else {
      const row = { ...sponsor };
      rows.push(row);
      if (sponsor.name !== "Anonymous" && sponsor.group) named.set(sponsor.group, row);
    }
  }
  return rows.toSorted((a, b) => b.amount - a.amount);
}

export const sponsorCount = (sponsors: Sponsor[]) => mergedSponsors(sponsors).length;

export const listOf = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

export type EntryStatus = DayStatus | "pool" | "us";

export interface Entry {
  key: string;
  status: EntryStatus;
  day?: number;
  date?: string;
  idea?: Idea | ShippedIdea;
  rank?: number;
  sponsors?: Sponsor[];
  guest?: string;
  hackathon?: string;
  cane?: boolean;
  early?: boolean;
}

export function statusLabel(entry: Entry, today: number) {
  if (entry.status === "queued") return entry.day === today ? "Up first" : raised(entry.idea!) ? "In the queue" : "Needs a sponsor";
  return { shipped: "Shipped", wrecked: "Shipwrecked", live: "Live now", guest: "Guest day", hackathon: "Hackathon", held: "Held", open: "Up for grabs", pool: "In the pool", us: "Sponsor us" }[entry.status];
}

export const tones: Record<EntryStatus, { dot: string; text: string; border: string; ring: string }> = {
  shipped: { dot: "bg-shipped", text: "text-shipped", border: "border-shipped", ring: "ring-shipped" },
  wrecked: { dot: "bg-wrecked", text: "text-wrecked", border: "border-wrecked", ring: "ring-wrecked" },
  live: { dot: "bg-live", text: "text-live", border: "border-live", ring: "ring-live" },
  queued: { dot: "bg-queued", text: "text-queued", border: "border-queued", ring: "ring-queued" },
  guest: { dot: "bg-guest", text: "text-guest", border: "border-guest", ring: "ring-guest" },
  hackathon: { dot: "bg-hackathon", text: "text-hackathon", border: "border-hackathon", ring: "ring-hackathon" },
  held: {
    dot: "bg-[repeating-linear-gradient(-45deg,var(--color-cane)_0_6px,#fff4ee_6px_12px)]",
    text: "text-cane",
    border: "border-cane",
    ring: "ring-cane",
  },
  open: { dot: "ring-1 ring-night-edge ring-inset", text: "text-night-sub", border: "border-night-edge", ring: "ring-night-edge" },
  pool: { dot: "ring-1 ring-queued ring-inset", text: "text-night-sub", border: "border-night-edge", ring: "ring-night-edge" },
  us: { dot: "bg-pop-blue", text: "text-pop-cyan", border: "border-pop-blue", ring: "ring-pop-blue" },
};

// A guest or hackathon day that has started wears hazard tape: its own colour striped with how it went.
// A candy cane stays striped with white, and its red turns green once its app ships.
const tapes: Record<"guest" | "hackathon" | "cane", Partial<Record<EntryStatus, string>>> = {
  guest: {
    shipped: "bg-[repeating-linear-gradient(-45deg,var(--color-guest)_0_5px,var(--color-shipped)_5px_10px)]",
    wrecked: "bg-[repeating-linear-gradient(-45deg,var(--color-guest)_0_5px,var(--color-wrecked)_5px_10px)]",
    live: "bg-[repeating-linear-gradient(-45deg,var(--color-guest)_0_5px,var(--color-live)_5px_10px)]",
  },
  hackathon: {
    shipped: "bg-[repeating-linear-gradient(-45deg,var(--color-hackathon)_0_5px,var(--color-shipped)_5px_10px)]",
    wrecked: "bg-[repeating-linear-gradient(-45deg,var(--color-hackathon)_0_5px,var(--color-wrecked)_5px_10px)]",
    live: "bg-[repeating-linear-gradient(-45deg,var(--color-hackathon)_0_5px,var(--color-live)_5px_10px)]",
  },
  cane: { shipped: "bg-[repeating-linear-gradient(-45deg,var(--color-shipped)_0_6px,#fff4ee_6px_12px)]" },
};
type Tapeable = Pick<Entry, "status" | "guest" | "hackathon" | "cane">;
const tapeFor = (entry: Tapeable) => (entry.guest ? tapes.guest : entry.hackathon ? tapes.hackathon : entry.cane ? tapes.cane : undefined)?.[entry.status];
export const taped = (entry: Tapeable) => Boolean(tapeFor(entry));
export const dotFor = (entry: Tapeable) => tapeFor(entry) ?? tones[entry.status].dot;
