<script setup lang="ts">
interface Feature {
	tag: string;
	title: string;
	description: string;
}

const features: Feature[] = [
	{
		tag: "AGENTS",
		title: "Multi-agent reviews",
		description: "Your own audit agents, or a 7-role orchestrated hearing.",
	},
	{
		tag: "VERDICT",
		title: "Verdicts, not scores",
		description: "ready or changes, graded A–E per dimension. Optional quality gate.",
	},
	{
		tag: "FOLLOW-UP",
		title: "Automatic follow-ups",
		description: "Each push re-reads the threads, resolves the fixed ones, grades again.",
	},
	{
		tag: "QUEUE",
		title: "Command center",
		description: "Keyboard triage, review SLA, dormant parking, PR brief, Ember.",
	},
	{
		tag: "TEAM",
		title: "Blameless team view",
		description: "Bottlenecks, recurring defects and silos. No individual scorecards.",
	},
	{
		tag: "ENGINE",
		title: "Claude Code inside",
		description:
			"Reviews run on Anthropic. OpenAI, Gemini and Ollama are selectable and health-checked, not executable yet.",
	},
];
</script>

<template>
	<section class="feature-section">
		<div class="feature-grid">
			<article v-for="feature in features" :key="feature.tag" class="feature-card">
				<span class="feature-tag">// {{ feature.tag }}</span>
				<h3 class="feature-title">{{ feature.title }}</h3>
				<p class="feature-description">{{ feature.description }}</p>
			</article>
		</div>
	</section>
</template>

<style scoped>
.feature-section {
	max-width: 1100px;
	margin: 0 auto;
	padding: 3rem 1.5rem;
}

.feature-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 1rem;
}

.feature-tag {
	display: block;
	margin-bottom: 0.6rem;
	color: var(--vp-c-brand-1);
	font-family: var(--vp-font-family-mono);
	font-size: 0.72rem;
	letter-spacing: 0.1em;
}

.feature-title {
	margin-bottom: 0.4rem;
	color: var(--vp-c-text-1);
	font-size: 1.05rem;
	font-weight: 600;
}

.feature-description {
	color: var(--vp-c-text-2);
	font-size: 0.92rem;
	line-height: 1.55;
}

@media (max-width: 900px) {
	.feature-grid {
		grid-template-columns: repeat(2, 1fr);
	}
}

@media (max-width: 600px) {
	.feature-grid {
		grid-template-columns: 1fr;
	}

	.feature-section {
		padding: 2rem 1rem;
	}
}
</style>
