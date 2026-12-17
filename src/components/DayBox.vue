<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch as watchDescription } from "vue";
import { brands } from "../data/brands";
import BrandIcon from "./BrandIcon.vue";
import ShareButton from "./ShareButton.vue";
import StreamEmbed from "./StreamEmbed.vue";
import {
  HACKATHONS,
  SPONSOR_AMOUNTS,
  countdown,
  countdownParts,
  dayStart,
  guestTitle,
  hackathonTitle,
  heldTitle,
  mergedSponsors,
  pad,
  raised,
  sponsorCount,
  statusLabel,
  tones,
  type Day,
  type Entry,
  type ShippedIdea,
} from "../data/days";
import { links, money, sponsorUs, isSponsorCents, SPONSOR_MIN, SPONSOR_MAX } from "../data/site";

const props = defineProps<{
  entry: Entry;
  days: Day[];
  pool: Entry[];
  today: number;
  isToday: boolean;
  now: number;
  amount: number;
  backed: boolean;
  headline: { tone: string; dot: string; text: string };
  nextDay?: number;
}>();
const emit = defineEmits<{ sponsor: [amount: number, anonymous: boolean]; pick: [key: string, amount: number]; again: [] }>();

const amount = ref(props.amount);
const custom = ref(false);
const customAmount = ref("");
const customInput = ref<HTMLInputElement>();
const overlayInput = ref<HTMLInputElement>();
async function enableCustom(overlay = false) {
  custom.value = true;
  await nextTick();
  (overlay ? overlayInput.value : customInput.value)?.focus();
}
const selectedAmount = computed(() => custom.value ? Number(customAmount.value) : amount.value);
const validAmount = computed(() => isSponsorCents(selectedAmount.value * 100));
function sponsorSelected() {
  if (validAmount.value) emit("sponsor", selectedAmount.value, anonymous.value);
}
const anonymous = ref(false);
const showAll = ref(false);
const video = ref<"demo" | "recording" | "shorts">("demo");
const sponsoring = ref(false);

const idea = computed(() => props.entry.idea);
const description = ref<HTMLParagraphElement>();
const descriptionExpanded = ref(false);
const descriptionOverflows = ref(false);
let descriptionObserver: ResizeObserver | undefined;
function measureDescription() {
  const el = description.value;
  if (!el) return;
  // Compare with three lines even while expanded, so resizing keeps the toggle accurate.
  descriptionOverflows.value = el.scrollHeight > parseFloat(getComputedStyle(el).lineHeight) * 3 + 1;
}
onMounted(() => {
  descriptionObserver = new ResizeObserver(measureDescription);
  if (description.value) descriptionObserver.observe(description.value);
  measureDescription();
});
onBeforeUnmount(() => descriptionObserver?.disconnect());
watchDescription(() => idea.value?.problem, async () => {
  descriptionExpanded.value = false;
  await nextTick();
  measureDescription();
});
const shippedIdea = computed(() => ({ recordingUrl: links.twitch, buildTime: "4:40:00", ...props.entry.idea }) as ShippedIdea);
const sponsors = computed(() => idea.value?.sponsors ?? props.entry.sponsors ?? []);
const total = computed(() => sponsors.value.reduce((sum, s) => sum + s.amount, 0));
const isTodayEntry = computed(() => props.entry.day === props.today);
const hackathon = computed(() => (props.entry.hackathon && props.entry.day ? HACKATHONS[props.entry.day] : undefined));
const label = computed(() => statusLabel(props.entry, props.today));
const glyph = computed(() => ({ live: "● ", shipped: "✓ ", wrecked: "✕ " })[props.entry.status as "live" | "shipped" | "wrecked"] ?? "");
const start = computed(() => dayStart(props.entry.day ?? 1));
const dayPrefix = computed(() => (props.entry.day ? `Day ${props.entry.day}: ` : ""));
const isLive = computed(() => props.entry.status === "live");
const isNext = computed(() => props.entry.day === props.nextDay && (props.entry.status === "queued" || props.entry.status === "guest" || props.entry.status === "hackathon"));
const isWrecked = computed(() => props.entry.status === "wrecked");
// A shipwrecked day lays out like a shipped one: it still has a recording, shorts and a write-up.
const isShipped = computed(() => props.entry.status === "shipped" || isWrecked.value);
const liveStyle = computed(() => isLive.value || isNext.value || isShipped.value);
// A candy cane or early app may not have had its own stream, so without a recording its box shows the app instead.
const recorded = computed(() => !(props.entry.cane || props.entry.early) || !!(idea.value as ShippedIdea | undefined)?.recordingUrl);
const watch = computed(() => (isLive.value ? links.twitch : isShipped.value && recorded.value ? shippedIdea.value.recordingUrl! : null));
const watchBrand = computed(() => (watch.value?.includes("youtube.com") ? "youtube" : "twitch"));
const hasShorts = computed(() => !!shippedIdea.value?.shorts?.length);
const videoTabs = computed(() => [
  ...(shippedIdea.value.demoUrl ? [["demo", "Demo"]] : []),
  ...(recorded.value ? [["recording", "Full build"]] : []),
  ...(hasShorts.value ? [["shorts", "Shorts"]] : []),
]);
const view = computed(() => videoTabs.value.some(([value]) => value === video.value) ? video.value : hasShorts.value ? "shorts" : "recording");
// YouTube shorts play in place, but only load YouTube once someone presses play.
const youtubeId = (url: string) => url.match(/youtube\.com\/shorts\/([\w-]+)/)?.[1];
const playing = ref("");
function play(url: string) {
  playing.value = url;
  window.posthog?.capture("short_played", { url });
}

function toggleSponsoring() {
  if (props.backed) emit("again");
  sponsoring.value = props.backed || !sponsoring.value;
}
const where = computed(() => {
  const { date, status } = props.entry;
  if (status === "us") return sponsorUs.team;
  if (status === "pool") return "No day yet";
  const waiting = (status === "queued" || status === "guest" || status === "hackathon") && start.value > props.now;
  return `${date}${waiting ? ` · starts in ${countdown(start.value - props.now)}` : ""}`;
});
const isUpFirst = computed(() => props.entry.status === "queued" && isTodayEntry.value);

const rows = computed(() => mergedSponsors(sponsors.value));
const count = computed(() => sponsorCount(sponsors.value));


const upNext = computed(() => {
  if (!isShipped.value || !isTodayEntry.value) return null;
  const next = props.days[props.today];
  if (!next) return null;
  const title = next.idea?.title ?? (next.status === "guest" ? guestTitle(next.day) : next.status === "hackathon" ? hackathonTitle(next.day) : next.status === "held" ? heldTitle : "Up for grabs");
  return { title, day: next.day };
});

const lastQueued = computed(() => props.days.findLast((d) => d.status === "queued"));

const line = computed(() => {
  const { status, rank, date } = props.entry;
  if (status === "pool") {
    const last = lastQueued.value;
    if (!last?.idea) return "";
    const bar = raised(last.idea);
    return bar
      ? `Sponsor it past ${money(bar)} and it takes day ${last.day} from ${last.idea.title}.`
      : `Sponsor it and it takes day ${last.day} from ${last.idea.title}.`;
  }
  if (status !== "queued") return "";
  if (isUpFirst.value) return "Once the clock starts we get 4 hours 40 minutes to ship it.";
  if (!total.value) return `#${rank} in the queue, pencilled in for ${date}. If it’s still at $0 by 10:00 that day, the day stays locked.`;
  if (rank === 1) return `Top of the queue. If nothing outfunds it by 10:00 on ${date}, we build it.`;
  return `#${rank} in the queue. Outfund the ones above it to move up.`;
});

const sponsorNote = computed(
  () =>
    ({
      guest: "The problem’s a secret, but you can back the day now.",
      shipped: "Already shipped. Back it anyway and get your name in the production credits.",
      wrecked: "This one sank. Back it anyway and help us raise the wreck.",
    })[props.entry.status as "guest" | "shipped" | "wrecked"] ?? "",
);

// Days that are fixed link by day; ideas still moving through the queue link by idea.
const shareUrl = computed(() => {
  const { status, day } = props.entry;
  const param = status === "shipped" || status === "wrecked" || status === "live" || status === "guest" || status === "hackathon" ? `day=${day}` : `idea=${idea.value?.id}`;
  return `${import.meta.env.SITE}/?${param}`;
});

const share = computed(() => {
  const title = idea.value?.title;
  const url = shareUrl.value;
  switch (props.entry.status) {
    case "queued":
    case "pool":
      return { label: "Share it, help it get funded", text: `Help get “${title}” built live on 40 for 40.`, url };
    case "live":
      return { label: "Share the stream", text: `We’re building “${title}” live right now on 40 for 40.`, url };
    case "shipped":
      if (!recorded.value && props.entry.early) return { label: "Share the app", text: `“${title}” shipped on 40 for 40 before its day even came round. Try it.`, url };
      if (!recorded.value) return { label: "Share the app", text: `“${title}” is a candy cane day on 40 for 40: an extra app we went back and built. Try it.`, url };
      return { label: "Share the app", text: `“${title}” got built live in ${shippedIdea.value.buildTime ?? "4:40:00"} on 40 for 40. Try it.`, url };
    case "wrecked":
      return { label: "Share the wreck", text: `We tried to build “${title}” live on 40 for 40 and it sank. Watch it go down.`, url };
    case "guest":
      return { label: "Share the guest day", text: `Secret guest day on 40 for 40, ${props.entry.date}. Who could it be?`, url };
    case "hackathon":
      return { label: "Share the plot twist", text: `Day ${props.entry.day} of 40 for 40: we ditched the plan and crashed a 3 hour hackathon.`, url };
    case "us":
      return { label: sponsorUs.share, text: "40 apps in 40 days, built live from London. Sponsor them so they can get real jobs.", url };
    default:
      return null;
  }
});

const thanks = computed(() => {
  const { status } = props.entry;
  const what = { guest: "a secret guest day", us: "40 for 40" }[status as "guest" | "us"] ?? `“${idea.value?.title}”`;
  const line =
    { guest: "Share it and get people guessing.", shipped: "Share it so more people try it.", wrecked: "Share it so more people watch it sink.", us: `${sponsorUs.share}.` }[status as "guest" | "shipped" | "wrecked" | "us"] ??
    "Share it to get it over the line.";
  const ask = status === "queued" || status === "pool" ? " Help get it built." : "";
  return { line, text: `I just backed ${what} on 40 for 40.${ask}` };
});

const unsponsored = computed(() =>
  [...props.days, ...props.pool].filter((e) => (e.status === "queued" || e.status === "pool") && e.idea && !raised(e.idea)).slice(0, 3),
);

const panel = "flex min-w-0 flex-col gap-2.5 rounded-md bg-night-panel p-4";
const kicker = "font-mono text-[11px] leading-snug font-medium tracking-wider text-night-muted uppercase";
const mainButton =
  "block cursor-pointer rounded-full border-0 bg-brand-lime text-brand-lime-ink hover:bg-brand-lime-hover px-4 py-3 text-center text-[15px] font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime";
const smallLink = "self-center font-mono text-xs font-medium text-night-sub underline-offset-3 hover:text-night-text";
const overlayPill =
  "cursor-pointer rounded-full border border-night-edge bg-night/60 px-3 py-1.5 font-mono text-xs font-medium text-night-text hover:border-night-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime";
const pill = "cursor-pointer rounded-full border border-night-edge bg-transparent font-mono text-xs font-medium text-night-text hover:border-night-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime";
</script>

<template>
  <section
    id="day-box"
    tabindex="-1"
    :aria-label="entry.day ? `Day ${entry.day}` : idea?.title"
    class="grid scroll-mt-4 gap-2 border-t-3 pt-2.5 outline-offset-4 [view-transition-name:day-box] focus-visible:outline-2 focus-visible:outline-brand-lime lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
    :class="tones[entry.status].border"
  >
    <div class="col-span-full flex flex-wrap justify-between gap-x-3 gap-y-1" :class="kicker">
      <span v-if="isTodayEntry || isNext" class="flex items-center gap-2" :class="headline.tone">
        <span class="size-[7px] shrink-0 rounded-full" :class="headline.dot"></span>{{ headline.text }}
      </span>
      <span v-else>{{ where }}</span>
      <span v-if="!isTodayEntry && !isNext" :class="tones[entry.status].text">{{ glyph }}{{ label }}</span>
    </div>

    <div class="relative flex min-w-0 flex-col self-start overflow-hidden rounded-md bg-night-panel max-lg:hidden">
      <div class="flex aspect-video flex-col bg-player lg:min-h-100">
        <div class="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5 p-4 text-center">
          <template v-if="isShipped">
            <video v-if="view === 'demo'" :src="shippedIdea.demoUrl" :poster="shippedIdea.demoPoster ?? shippedIdea.screenshot" controls playsinline preload="none" aria-label="App demo" class="absolute inset-x-0 bottom-0 h-[calc(100%-3.5rem)] w-full object-contain" />
            <div v-else-if="view === 'shorts'" class="absolute inset-0 flex justify-center gap-2 px-3 pt-13 pb-3">
              <template v-for="short in shippedIdea.shorts" :key="short.title">
              <iframe
                v-if="playing === short.url"
                :src="`https://www.youtube-nocookie.com/embed/${youtubeId(short.url)}?autoplay=1`"
                :title="short.title"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowfullscreen
                class="aspect-[9/16] h-full min-w-0 rounded-md border-0 bg-night-tile"
              ></iframe>
              <button
                v-else-if="youtubeId(short.url)"
                type="button"
                class="relative flex aspect-[9/16] h-full min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-md border-0 bg-night-tile p-2.5 text-left text-night-text ring-night-edge hover:ring-1 focus-visible:outline-2 focus-visible:outline-brand-lime"
                @click="play(short.url)"
              >
                <img :src="`https://i.ytimg.com/vi/${youtubeId(short.url)}/hq2.jpg`" alt="" class="absolute inset-0 size-full object-cover opacity-60" />
                <BrandIcon :brand="short.platform" class="relative size-3.5 text-night-text" />
                <span class="sr-only">Play on {{ brands[short.platform].name }}</span>
                <span class="relative self-center text-2xl" aria-hidden="true">▶</span>
                <span class="relative rounded bg-night/70 p-1 text-xs leading-snug font-semibold text-pretty">{{ short.title }}</span>
              </button>
              <a
                v-else
                :href="short.url"
                target="_blank"
                rel="noopener"
                class="flex aspect-[9/16] h-full min-w-0 flex-col justify-between rounded-md bg-night-tile p-2.5 text-left text-night-text no-underline ring-night-edge hover:ring-1 focus-visible:outline-2 focus-visible:outline-brand-lime"
              >
                <BrandIcon :brand="short.platform" class="size-3.5 text-night-muted" />
                <span class="sr-only">{{ brands[short.platform].name }}</span>
                <span class="self-center text-2xl" aria-hidden="true">▶</span>
                <span class="text-xs leading-snug font-semibold text-pretty">{{ short.title }}</span>
              </a>
              </template>
            </div>
            <a v-else-if="!recorded" :href="shippedIdea.appUrl" target="_blank" rel="noopener" class="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-lime">
              <img :src="shippedIdea.screenshot" alt="Open the app" class="size-full object-contain" />
            </a>
            <template v-else>
              <img v-if="shippedIdea.screenshot ?? shippedIdea.still" :src="shippedIdea.screenshot ?? shippedIdea.still" alt="" class="absolute inset-0 size-full object-cover object-top opacity-35" />
              <a :href="shippedIdea.recordingUrl" target="_blank" rel="noopener" class="relative rounded-full bg-brand-lime text-brand-lime-ink hover:bg-brand-lime-hover px-5 py-3 text-[15px] font-semibold no-underline">▶ Watch the full build</a>
              <p class="relative m-0 font-mono text-xs text-night-sub">All {{ shippedIdea.buildTime ?? "4:40:00" }} of it, on {{ brands[watchBrand].name }}.</p>
            </template>
            <div v-if="videoTabs.length > 1" class="absolute top-2.5 left-2.5 z-1 flex gap-1.5" role="group" aria-label="Video">
              <button
                v-for="[value, text] in videoTabs"
                :key="value"
                type="button"
                :aria-pressed="view === value"
                class="bg-night/60 px-3 py-1.5 aria-pressed:border-brand-lime aria-pressed:text-brand-lime"
                :class="pill"
                @click="video = value as 'demo' | 'recording' | 'shorts'"
              >{{ text }}</button>
            </div>
            <ShareButton v-if="share" class="absolute top-2.5 right-2.5 z-1 max-w-[calc(100%-11rem)] justify-end" v-bind="share" label="Share" />
          </template>

          <template v-else-if="isLive || isNext">
            <StreamEmbed v-if="isLive" />
            <template v-else>
              <span :class="kicker">Starts in</span>
              <div class="flex gap-[.35em] font-mono text-[clamp(28px,4.4vw,52px)] leading-none font-medium tabular-nums" role="timer">
                <span v-for="[value, unit] in countdownParts(start - now)" :key="unit">{{ pad(value) }}<small class="text-[.4em] text-night-muted">{{ unit }}</small></span>
              </div>
              <p class="m-0 font-mono text-xs leading-normal text-night-muted">10:00 {{ entry.date }} UK. Then the clock starts: 4:40:00.</p>
            </template>
            <span
              class="absolute top-2.5 left-2.5 z-1 flex items-center gap-1.5 rounded-[3px] px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-night"
              :class="isLive ? 'bg-live' : 'bg-queued'"
            >{{ isLive ? "● LIVE" : "UP NEXT" }}</span>
            <div class="absolute top-2.5 right-2.5 z-1 flex max-w-[calc(100%-5.5rem)] flex-wrap justify-end gap-1.5">
              <button type="button" :aria-expanded="sponsoring" :class="overlayPill" @click="toggleSponsoring">Sponsor</button>
              <ShareButton v-if="share" class="justify-end" v-bind="share" label="Share" />
            </div>
          </template>

          <template v-else-if="entry.status === 'queued'">
            <span :class="kicker">Day {{ entry.day }} starts in</span>
            <div class="flex gap-[.35em] font-mono text-[clamp(28px,4.4vw,52px)] leading-none font-medium tabular-nums" role="timer">
              <span v-for="[value, unit] in countdownParts(start - now)" :key="unit">{{ pad(value) }}<small class="text-[.4em] text-night-muted">{{ unit }}</small></span>
            </div>
            <p class="m-0 font-mono text-xs leading-normal text-night-muted">10:00 {{ entry.date }} UK, if it’s still funded by then.</p>
          </template>

          <template v-else-if="entry.status === 'guest'">
            <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5.5 fill-none stroke-current stroke-2 opacity-75">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span :class="kicker">Top secret</span>
            <p class="m-0 font-mono text-xs text-night-muted">Revealed live at 10:00 UK on {{ entry.date }}</p>
          </template>

          <template v-else-if="entry.status === 'held'">
            <svg aria-hidden="true" viewBox="0 0 24 24" stroke-linecap="round" class="size-6 fill-none stroke-cane stroke-[2.5]">
              <path d="M8 21V8a4 4 0 0 1 8 0" />
            </svg>
            <span :class="kicker">Candy cane</span>
            <p class="m-0 font-mono text-xs text-night-muted">Held for Christmas week, {{ entry.date }}</p>
          </template>

          <template v-else-if="entry.status === 'hackathon'">
            <template v-if="hackathon?.image">
              <img :src="hackathon.image" :alt="hackathon.imageAlt ?? ''" class="absolute inset-0 size-full object-cover brightness-75 saturate-75" />
              <div class="absolute inset-0 bg-night/35"></div>
            </template>
            <div class="relative flex flex-col items-center gap-1.5 rounded-lg px-4 py-3" :class="hackathon?.image && 'bg-night/80 backdrop-blur-sm'">
              <svg aria-hidden="true" viewBox="0 0 24 24" stroke-linejoin="round" class="size-5.5 fill-none stroke-hackathon stroke-2">
                <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
              </svg>
              <span :class="kicker">Plot twist</span>
              <p class="m-0 font-mono text-xs text-night-muted">Hackathon at {{ hackathon?.where }}, {{ entry.date }}</p>
            </div>
          </template>

          <template v-else-if="entry.status === 'us'">
            <video v-if="sponsorUs.video" :src="sponsorUs.video" :poster="sponsorUs.still" controls playsinline class="absolute inset-0 size-full bg-player object-cover"></video>
            <template v-else>
              <img :src="sponsorUs.still" alt="" class="absolute inset-0 size-full object-cover brightness-75 saturate-75" />
              <div class="absolute inset-0 bg-night/45"></div>
              <div class="relative flex flex-col gap-1.5 rounded-lg bg-night/80 px-4 py-3 backdrop-blur-sm">
                <span :class="kicker">Video coming soon</span>
                <p class="m-0 font-mono text-xs text-night-text">We’re recording it. Probably in one take.</p>
              </div>
            </template>
          </template>

          <template v-else-if="entry.status === 'pool'">
            <span :class="kicker">No day, no stream yet</span>
            <p class="m-0 font-mono text-xs text-night-muted">Sponsor it onto the board and we build it live.</p>
          </template>

          <template v-else>
            <span :class="kicker">Nothing booked yet</span>
            <p class="m-0 font-mono text-xs text-night-muted">{{ entry.date }} is up for grabs</p>
          </template>
        </div>

        <div v-if="isLive || isNext" class="flex shrink-0 border-t border-night-line font-mono text-xs text-night-sub">
          <template v-if="rows.length">
            <span
              class="relative z-1 shrink-0 bg-player py-2 pr-2 pl-4 text-[10px] tracking-wider text-night-muted uppercase after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:w-6 after:bg-linear-to-r after:from-player after:to-transparent"
            >Sponsored by</span>
            <div class="@container min-w-0 flex-1 overflow-hidden py-2 motion-reduce:overflow-x-auto">
              <div class="flex w-max motion-safe:animate-credits hover:[animation-play-state:paused]">
                <ul
                  v-for="copy in 2"
                  :key="copy"
                  :aria-hidden="copy === 2"
                  :aria-label="copy === 1 ? 'Sponsors' : undefined"
                  class="m-0 flex min-w-[100cqw] shrink-0 list-none justify-around gap-8 p-0 px-4"
                >
                  <li v-for="(r, index) in rows" :key="index" class="whitespace-nowrap">{{ r.name }} <span class="text-night-text">{{ money(r.amount) }}</span></li>
                </ul>
              </div>
            </div>
          </template>
          <p v-else class="m-0 px-4 py-2">No sponsors yet. Be the first.</p>
        </div>
      </div>

      <div v-if="(isLive || isNext) && (backed || sponsoring)" class="border-t border-night-line px-2.5 py-2 sm:absolute sm:top-12 sm:right-2.5 sm:z-1 sm:max-w-[calc(100%-1.25rem)] sm:border-0 sm:p-0">
        <p v-if="backed" class="m-0 py-1.5 font-mono text-xs text-night-text sm:rounded-full sm:bg-night/60 sm:px-3">You’re sponsor #{{ count }}. Thank you!</p>
        <form v-else class="grid grid-cols-4 gap-1.5 rounded-lg bg-night-panel p-2" aria-label="Amount" @submit.prevent="sponsorSelected">
          <button
            v-for="a in SPONSOR_AMOUNTS"
            :key="a"
            type="button"
            :aria-label="`Sponsor with ${money(a)}`"
            class="min-w-0 px-1!"
            :class="overlayPill"
            @click="emit('sponsor', a, anonymous)"
          >{{ money(a) }}</button>
          <button type="button" :aria-expanded="custom" :class="[overlayPill, custom ? 'col-span-1' : 'col-span-2']" @click="enableCustom(true)">Custom</button>
          <input v-if="custom" ref="overlayInput" v-model="customAmount" type="number" inputmode="numeric" :min="SPONSOR_MIN" :max="SPONSOR_MAX" step="1" required placeholder="$" aria-label="Custom amount (USD)" :title="`${money(SPONSOR_MIN)} minimum`" class="w-full min-w-0 rounded-full border border-night-edge bg-night px-2 py-1 text-sm text-night-text focus-visible:outline-2 focus-visible:outline-brand-lime" />
          <div class="col-span-2 flex items-center justify-between gap-2">
            <button
              type="button"
              :aria-pressed="anonymous"
              class="px-2.5! aria-pressed:border-brand-lime aria-pressed:text-brand-lime"
              :class="overlayPill"
              @click="anonymous = !anonymous"
            >Anonymous</button>
            <span v-if="custom" class="text-[10px] whitespace-nowrap text-night-muted">{{ money(SPONSOR_MIN) }} minimum</span>
          </div>
          <button v-if="custom" type="submit" :disabled="!validAmount" :class="overlayPill" class="col-span-2 disabled:opacity-40">{{ validAmount ? `Sponsor ${money(selectedAmount)}` : "Sponsor" }}</button>
        </form>
      </div>

    </div>

    <div class="lg:h-0 lg:min-h-full lg:overflow-y-auto" :class="panel">
      <template v-if="entry.status === 'open'">
        <h2 class="m-0 text-[26px] leading-[1.04] font-semibold tracking-tight md:text-3xl">{{ dayPrefix }}Sponsor this day</h2>
        <p class="m-0 text-[15px] leading-snug text-night-sub text-pretty">Nothing’s booked for {{ entry.date }} yet. Bring a problem and sponsor it, and the queue grows into this day.</p>
        <p class="m-0 text-[15px] leading-snug text-pretty">The idea with the most sponsorship goes first.</p>
        <a href="#join" :class="mainButton">Bring your own problem</a>
        <div v-if="unsponsored.length" class="mt-auto border-t border-night-line pt-3">
          <div :class="kicker">Or sponsor one of these</div>
          <ul class="m-0 list-none p-0">
            <li v-for="e in unsponsored" :key="e.key" class="flex items-center justify-between gap-2.5 border-t border-night-line py-2.5 first:border-t-0">
              <span class="min-w-0">
                <span class="block text-sm font-semibold">{{ e.idea!.title }}</span>
                <span v-if="e.idea!.owner" class="mt-0.5 block font-mono text-xs text-night-muted">{{ e.idea!.owner }}</span>
              </span>
              <button
                type="button"
                :aria-label="`Sponsor ${e.idea!.title} with ${money(SPONSOR_AMOUNTS[0])}`"
                class="shrink-0 px-2.5 py-1.5"
                :class="pill"
                @click="emit('pick', e.key, SPONSOR_AMOUNTS[0])"
              >+ {{ money(SPONSOR_AMOUNTS[0]) }}</button>
            </li>
          </ul>
        </div>
      </template>

      <template v-else>
        <p v-if="entry.guest && (entry.status !== 'guest' || entry.guest !== guestTitle())" class="m-0 -mb-1 font-mono text-xs font-medium tracking-wide text-guest uppercase">{{ entry.guest }}</p>
        <p v-if="entry.hackathon" class="m-0 -mb-1 font-mono text-xs font-medium tracking-wide text-hackathon uppercase">{{ entry.hackathon }}</p>
        <p v-if="entry.status === 'held'" class="m-0 -mb-1 font-mono text-xs font-medium tracking-wide text-cane uppercase">Held</p>
        <p v-else-if="entry.cane" class="m-0 -mb-1 font-mono text-xs font-medium tracking-wide text-shipped uppercase">{{ heldTitle }}</p>
        <div class="flex items-start justify-between gap-3">
          <h2 class="m-0 min-w-0 text-[26px] leading-[1.04] font-semibold tracking-tight md:text-3xl">{{ dayPrefix }}{{ idea?.title ?? (entry.status === "held" ? heldTitle : entry.hackathon ? "Hackathon day" : guestTitle()) }}</h2>
          <!-- Narrow screens have no room for the player, so its links move up here. -->
          <div v-if="watch || share" class="flex shrink-0 items-center gap-1.5 max-[24rem]:flex-col max-[24rem]:items-end lg:hidden">
            <a v-if="watch" :href="watch" target="_blank" rel="noopener" :aria-label="`Watch on ${brands[watchBrand].name}`" class="grid size-[30px] place-items-center p-0" :class="overlayPill"
              ><BrandIcon :brand="watchBrand" class="size-3.5"
            /></a>
            <ShareButton v-if="share" class="justify-end" v-bind="share" label="Share" />
          </div>
        </div>
        <div v-if="idea" class="min-w-0 shrink-0">
          <p id="day-description" ref="description" class="m-0 text-[15px] leading-snug wrap-anywhere whitespace-pre-line text-night-sub text-pretty" :class="!descriptionExpanded && 'line-clamp-3'"><span class="text-brand-yellow">(</span>{{ idea.problem }}<span class="text-brand-yellow">)</span></p>
          <button
            v-if="descriptionOverflows"
            type="button"
            :aria-expanded="descriptionExpanded"
            aria-controls="day-description"
            class="min-h-11 cursor-pointer rounded border-0 bg-transparent px-1 text-left font-mono text-xs font-medium text-night-sub underline underline-offset-3 hover:text-night-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime"
            @click="descriptionExpanded = !descriptionExpanded"
          >{{ descriptionExpanded ? "Show less" : "Read more" }}</button>
        </div>
        <template v-else-if="hackathon">
          <p v-for="paragraph in hackathon.story" :key="paragraph" class="m-0 text-[15px] leading-snug text-night-sub text-pretty">{{ paragraph }}</p>
          <ul class="m-0 flex list-none flex-col gap-1.5 p-0">
            <li v-for="rule in hackathon.rules" :key="rule" class="flex gap-2 text-[15px] leading-snug text-pretty">
              <span aria-hidden="true" class="mt-[0.45em] size-1.5 shrink-0 rounded-full bg-hackathon"></span>{{ rule }}
            </li>
          </ul>
        </template>
        <template v-else-if="entry.status === 'held'">
          <p class="m-0 text-[15px] leading-snug text-night-sub text-pretty">Throughout 40 for 40, there have been multiple ideas we’ve had to put aside for various reasons: out of scope, didn’t solve the problem perfectly, didn’t fit the form factor. The “candy cane” days are reserved for us to go back and build them.</p>
        </template>
        <template v-else>
          <p class="m-0 text-[15px] leading-snug text-night-sub text-pretty">A special guest brings their own problem and builds it with us. It stays a secret until 10:00 on {{ entry.date }}.</p>
          <p class="m-0 text-[15px] leading-snug text-pretty">Same rules as every day: 4 hours 40 minutes on the clock, live on Twitch.</p>
        </template>
        <p v-if="entry.status === 'us'" class="m-0 text-[15px] leading-snug text-pretty">{{ sponsorUs.pitch }}</p>
        <ShareButton v-if="share && !liveStyle" class="max-lg:hidden" v-bind="share" />
        <p v-if="line" class="m-0 text-[15px] leading-snug text-pretty">{{ line }}</p>
        <p v-if="isWrecked" class="m-0 text-[15px] leading-snug text-pretty">Ran out of clock. This one never left the harbour.</p>
        <p v-if="upNext" class="m-0 text-[15px] leading-snug text-pretty">Up next on Day {{ upNext.day }}: {{ upNext.title }}.</p>
        <div v-if="isShipped && (shippedIdea.appUrl || shippedIdea.postUrl)" class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a v-if="shippedIdea.appUrl" :href="shippedIdea.appUrl" target="_blank" rel="noopener" class="min-w-56" :class="mainButton">{{ isWrecked ? "See how far we got" : "Try this idea" }} ↗</a>
          <a v-if="shippedIdea.postUrl" :href="shippedIdea.postUrl" target="_blank" rel="noopener" :class="smallLink">Read how it went ↗</a>
        </div>
        <video v-if="isShipped && shippedIdea.demoUrl" :src="shippedIdea.demoUrl" :poster="shippedIdea.demoPoster ?? shippedIdea.screenshot" controls playsinline preload="none" aria-label="App demo" class="aspect-video w-full rounded-md bg-player lg:hidden" />
        <a v-if="entry.status === 'guest'" href="#join" class="self-start" :class="smallLink">Suggest a guest</a>

        <div v-if="!entry.hackathon && !entry.cane" class="mt-auto flex flex-col gap-2.5 border-t border-night-line pt-3">
          <template v-if="backed">
            <div :class="kicker">Thank you</div>
            <p class="m-0 text-[22px] leading-tight font-semibold tracking-tight">You’re sponsor #{{ count }}.</p>
            <p class="m-0 text-[15px] leading-snug text-night-sub text-pretty">{{ thanks.line }}</p>
            <ShareButton label="Share" :text="thanks.text" :url="shareUrl" expanded />
            <button
              type="button"
              class="cursor-pointer self-start border-0 bg-transparent p-0 font-mono text-xs font-medium text-night-sub underline underline-offset-3 hover:text-night-text"
              @click="emit('again')"
            >Sponsor again</button>
          </template>

          <template v-else>
            <div class="relative flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <div class="flex items-baseline gap-2">
                <span :class="kicker">{{ { guest: "Sponsor this day", us: "Sponsor us" }[entry.status as "guest" | "us"] ?? "Sponsor this idea" }}</span>
                <span v-if="custom" class="text-[10px] whitespace-nowrap text-night-muted">{{ money(SPONSOR_MIN) }} minimum</span>
              </div>
              <button
                v-if="rows.length"
                type="button"
                :aria-expanded="showAll"
                class="cursor-pointer border-0 bg-transparent p-0 font-mono text-xs font-medium text-night-sub underline-offset-3 hover:text-night-text hover:underline"
                @click="showAll = !showAll"
              >{{ count }} {{ count === 1 ? "sponsor" : "sponsors" }} · {{ money(total) }} {{ showAll ? "▴" : "▾" }}</button>
              <span v-else class="font-mono text-xs text-night-muted">No sponsors yet</span>
              <ul
                v-if="showAll"
                class="absolute inset-x-0 bottom-full z-10 m-0 mb-1.5 flex max-h-40 list-none flex-col gap-1.5 overflow-y-auto rounded-md border border-night-edge bg-night-tile p-2.5 text-sm shadow-xl"
              >
                <li v-for="(r, index) in rows" :key="index" class="flex justify-between gap-3">
                  <span>{{ r.name }}</span><span class="font-mono text-xs font-medium">{{ money(r.amount) }}</span>
                </li>
              </ul>
            </div>
            <p v-if="sponsorNote" class="m-0 text-sm text-night-sub text-pretty">{{ sponsorNote }}</p>

            <div class="@container flex flex-wrap gap-1.5">
              <form class="grid min-w-[18rem] flex-[2] grid-cols-4 gap-1.5" aria-label="Amount" @submit.prevent="sponsorSelected">
                <button
                  v-for="a in SPONSOR_AMOUNTS"
                  :key="a"
                  type="button"
                  :aria-pressed="!custom && amount === a"
                  class="min-w-0 px-1 py-2 aria-pressed:border-brand-lime aria-pressed:text-brand-lime"
                  :class="pill"
                  @click="amount = a; custom = false"
                >{{ money(a) }}</button>
                <button type="button" :aria-pressed="custom" class="min-w-0 px-1 py-2 aria-pressed:border-brand-lime aria-pressed:text-brand-lime" :class="[pill, custom ? 'col-span-1' : 'col-span-2']" @click="enableCustom()">Custom</button>
                <input v-if="custom" id="sponsor-custom" ref="customInput" v-model="customAmount" type="number" inputmode="numeric" :min="SPONSOR_MIN" :max="SPONSOR_MAX" step="1" required placeholder="$" aria-label="Custom amount (USD)" :title="`${money(SPONSOR_MIN)} minimum`" class="w-full min-w-0 rounded-full border border-night-edge bg-night px-2 py-2 text-sm text-night-text focus-visible:outline-2 focus-visible:outline-brand-lime" />
              </form>
              <button id="sponsor-button" type="button" :disabled="!validAmount" class="flex-1 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40" :class="mainButton" @click="sponsorSelected">
                {{ validAmount ? `Sponsor ${money(selectedAmount)}` : "Sponsor" }}
              </button>
            </div>
            <label class="flex cursor-pointer items-center gap-2 text-sm text-night-sub">
              <input v-model="anonymous" type="checkbox" class="m-0 size-4 accent-night-text" /> Keep me anonymous
            </label>
          </template>
        </div>
      </template>
    </div>
  </section>
</template>
