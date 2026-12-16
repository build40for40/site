<script setup lang="ts">
import { dotFor, pad, taped, tones, type EntryStatus } from "../data/days";

defineProps<{
  status: EntryStatus;
  label: string;
  selected: boolean;
  number?: number;
  title?: string;
  sub?: string;
  today?: boolean;
  guest?: string;
  hackathon?: string;
  cane?: boolean;
}>();
defineEmits<{ select: [] }>();
</script>

<template>
  <li class="relative">
    <button
      type="button"
      :aria-label="label"
      :aria-pressed="selected"
      :title="title"
      class="absolute inset-0 flex cursor-pointer flex-col gap-0.5 overflow-hidden rounded-md border-0 bg-night-tile px-2 pt-2 pb-1.5 text-left text-night-text hover:brightness-115 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime"
      :class="[
        status === 'open' && 'border-[1.5px] border-dashed border-night-line bg-transparent hover:border-night-edge',
        status === 'pool' && 'bg-night-panel ring-1 ring-night-line ring-inset',
        today && ['ring-2', tones[status].ring],
        selected && 'outline-2 outline-offset-2 outline-brand-lime',
      ]"
      @click="$emit('select')"
    >
      <span
        v-if="status !== 'open' && status !== 'pool'"
        aria-hidden="true"
        class="absolute inset-x-0 top-0"
        :class="[dotFor({ status, guest, hackathon, cane }), taped({ status, guest, hackathon, cane }) || status === 'held' ? 'h-1.5' : 'h-[3px]']"
      ></span>
      <span v-if="number" class="font-mono text-[11px] leading-none font-medium" :class="status === 'open' ? 'text-night-muted' : 'text-night-sub'">{{ pad(number) }}</span>
      <span v-if="title" class="line-clamp-2 text-xs leading-[1.15] font-semibold wrap-break-word">{{ title }}</span>
      <span v-if="sub" class="mt-auto truncate font-mono text-[11px] leading-none font-medium text-night-sub">{{ sub }}</span>
      <svg v-if="cane" aria-hidden="true" viewBox="0 0 24 24" stroke-linecap="round" class="absolute right-2 bottom-2 size-3.5 fill-none stroke-[2.5]" :class="status === 'held' ? 'stroke-cane' : 'stroke-shipped'">
        <path d="M8 21V8a4 4 0 0 1 8 0" />
      </svg>
      <svg v-else-if="status === 'guest'" aria-hidden="true" viewBox="0 0 24 24" class="absolute right-2 bottom-2 size-3.5 fill-none stroke-current stroke-2 opacity-70">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <svg
        v-else-if="hackathon"
        aria-hidden="true"
        viewBox="0 0 24 24"
        stroke-linejoin="round"
        class="absolute right-2 bottom-2 size-3.5 fill-none stroke-hackathon stroke-2"
      >
        <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
      </svg>
      <svg v-else-if="taped({ status, guest })" aria-hidden="true" viewBox="0 0 24 24" class="absolute right-2 bottom-2 size-3.5 fill-none stroke-guest stroke-2">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    </button>
  </li>
</template>
