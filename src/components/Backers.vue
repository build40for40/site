<script setup lang="ts">
import { onMounted, ref } from "vue";

// Everyone who paid, under whatever name they gave, pen names included. Anonymous payments are only counted.
const backers = ref<{ names: string[]; anonymous: number } | null>(null);

onMounted(() => {
  fetch("/api/backers")
    .then((response) => (response.ok ? response.json() : null))
    .then((body) => (backers.value = body))
    .catch(() => {});
});
</script>

<template>
  <p v-if="backers && (backers.names.length || backers.anonymous)" class="m-0 font-mono text-sm leading-relaxed text-night-sub text-pretty md:text-base">
    <template v-for="(name, i) in backers.names" :key="name"><span class="whitespace-nowrap text-night-text">{{ name }}</span><span v-if="i < backers.names.length - 1" aria-hidden="true" class="text-night-muted"> · </span><span v-if="i < backers.names.length - 1" class="sr-only">, </span></template>
    <template v-if="backers.anonymous">{{ backers.names.length ? " and " : "" }}{{ backers.anonymous }} anonymous {{ backers.anonymous === 1 ? "backer" : "backers" }}</template>.
  </p>
</template>
