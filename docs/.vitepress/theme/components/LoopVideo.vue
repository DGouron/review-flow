<script setup lang="ts">
import { withBase } from "vitepress";
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{ name: string; label: string }>();

const video = ref<HTMLVideoElement | null>(null);
const reducedMotion = ref(false);
let visibility: IntersectionObserver | null = null;

async function play(): Promise<void> {
	try {
		await video.value?.play();
	} catch {
		reducedMotion.value = true;
	}
}

function followVisibility(entries: IntersectionObserverEntry[]): void {
	if (entries.some((entry) => entry.isIntersecting)) {
		void play();
		return;
	}
	video.value?.pause();
}

onMounted(() => {
	reducedMotion.value = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (reducedMotion.value || !video.value) return;
	visibility = new IntersectionObserver(followVisibility, { threshold: 0.25 });
	visibility.observe(video.value);
});

onBeforeUnmount(() => visibility?.disconnect());
</script>

<template>
	<figure class="loop-video">
		<video
			ref="video"
			:src="withBase(`/media/${props.name}.mp4`)"
			:poster="withBase(`/media/${props.name}-poster.webp`)"
			:aria-label="props.label"
			:controls="reducedMotion"
			muted
			loop
			playsinline
			preload="metadata"
			width="1280"
			height="720"
		/>
		<figcaption v-if="$slots.default"><slot /></figcaption>
	</figure>
</template>

<style scoped>
.loop-video {
	margin: 1.5rem 0;
}

.loop-video video {
	display: block;
	width: 100%;
	height: auto;
	border: 1px solid #252b3b;
	border-radius: 12px;
	background: #0b0d12;
	box-shadow: 0 18px 50px -24px rgba(0, 0, 0, 0.6);
}

.loop-video figcaption {
	margin-top: 0.6rem;
	font-size: 0.85rem;
	color: var(--vp-c-text-2);
	text-align: center;
}
</style>
