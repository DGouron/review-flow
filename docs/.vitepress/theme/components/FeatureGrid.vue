<script setup lang="ts">
interface Feature {
	icon: string;
	title: string;
	description: string;
}

const features: Feature[] = [
	{
		icon: "🤖",
		title: "Multi-Agent Reviews",
		description:
			"Specialized audit agents per project, or a 7-role orchestrated hearing you watch live in the 3D Tribunal.",
	},
	{
		icon: "⚖️",
		title: "Verdicts, Not Scores",
		description:
			"Every review ends with a ready or changes verdict and A–E grades per dimension. An optional quality gate blocks approval.",
	},
	{
		icon: "🧠",
		title: "Provider-Ready Engine",
		description:
			"Reviews run on Anthropic today. OpenAI, Gemini and Ollama are already selectable and health-checked per repository.",
	},
	{
		icon: "📡",
		title: "Command Center Dashboard",
		description:
			"High-density review queue with keyboard triage, review SLA, dormant PR parking, PR briefs and the Ember assistant.",
	},
	{
		icon: "🤝",
		title: "Blameless Team Intelligence",
		description:
			"Cycle-time bottlenecks, recurring defect patterns, knowledge silos and review load — no individual scorecards.",
	},
	{
		icon: "🔄",
		title: "Automated Follow-Ups",
		description:
			"On GitLab and GitHub, each push re-reads the threads, resolves the fixed ones and grades the review again.",
	},
];
</script>

<template>
	<section class="feature-section">
		<div class="feature-grid">
			<article
				v-for="feature in features"
				:key="feature.title"
				class="feature-card"
			>
				<span class="feature-icon">{{ feature.icon }}</span>
				<h3 class="feature-title">{{ feature.title }}</h3>
				<p class="feature-description">{{ feature.description }}</p>
			</article>
		</div>
	</section>
</template>

<style scoped>
.feature-section {
	padding: 4rem 1.5rem;
	max-width: 1200px;
	margin: 0 auto;
}

.feature-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 1.5rem;
}

.feature-icon {
	font-size: 1.75rem;
	display: block;
	margin-bottom: 0.75rem;
}

.feature-title {
	font-size: 1.1rem;
	font-weight: 600;
	margin-bottom: 0.5rem;
	color: var(--vp-c-text-1);
}

.feature-description {
	font-size: 0.95rem;
	color: var(--vp-c-text-2);
	line-height: 1.6;
}

@media (max-width: 768px) {
	.feature-grid {
		grid-template-columns: 1fr;
	}

	.feature-section {
		padding: 2rem 1rem;
	}
}
</style>
