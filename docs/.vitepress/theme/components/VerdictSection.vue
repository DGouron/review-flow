<script setup lang="ts">
import { withBase } from "vitepress";
import { defineAsyncComponent } from "vue";

const VerdictPlayground = defineAsyncComponent(() => import("./VerdictPlayground.vue"));
</script>

<template>
	<section class="verdict-section">
		<h2 class="verdict-heading">Verdicts, not scores</h2>
		<p class="verdict-lead">
			Every finding gets a ruling. The worst retained one sets the grade. Try it.
		</p>
		<ClientOnly>
			<VerdictPlayground />
		</ClientOnly>
		<a class="verdict-link" :href="withBase('/guide/review-skills#how-a-verdict-is-computed')">How a verdict is computed →</a>
	</section>
</template>

<style scoped>
.verdict-section {
	max-width: 1100px;
	margin: 0 auto;
	padding: 3rem 1.5rem;
	text-align: center;
}

.verdict-heading {
	margin-bottom: 0.5rem;
	color: var(--vp-c-text-1);
	font-size: 2rem;
	font-weight: 700;
}

.verdict-lead {
	color: var(--vp-c-text-2);
}

.verdict-section :deep(.playground) {
	text-align: left;
}

.verdict-link {
	color: var(--vp-c-brand-1);
	font-size: 0.9rem;
	text-decoration: none;
}

.verdict-link:hover {
	text-decoration: underline;
}

@media (max-width: 640px) {
	.verdict-section {
		padding: 2rem 1rem;
	}

	.verdict-heading {
		font-size: 1.5rem;
	}
}
</style>
