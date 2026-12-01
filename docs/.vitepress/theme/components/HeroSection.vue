<script setup lang="ts">
import { withBase } from "vitepress";
import { VPButton } from "vitepress/theme";
</script>

<template>
	<section class="hero-section">
		<div class="hero-content">
			<p class="hero-kicker">// REVIEWFLOW</p>
			<h1 class="hero-title">
				Assign a reviewer.
				<br />
				<span class="gradient-text">Get a verdict.</span>
			</h1>
			<p class="hero-tagline">
				Claude Code reviews your GitLab merge requests and GitHub pull requests,
				posts the threads, and follows up on every push.
			</p>
			<div class="hero-actions">
				<VPButton
					tag="a"
					size="medium"
					theme="brand"
					href="/guide/quick-start"
					text="Get Started"
				/>
				<VPButton
					tag="a"
					size="medium"
					theme="alt"
					href="https://github.com/DGouron/review-flow"
					text="View on GitHub"
				/>
			</div>
		</div>
		<img
			class="hero-pipeline"
			:src="withBase('/media/review-pipeline.svg')"
			alt="Review pipeline: PR assigned, queued, checked out in a worktree, reviewed, given a verdict and posted; after a fix, the follow-up rules it ready."
			width="960"
			height="236"
		/>
	</section>
</template>

<style scoped>
.hero-section {
	padding: 5rem 1.5rem 2rem;
	text-align: center;
	background:
		radial-gradient(ellipse at 20% 30%, rgba(244, 169, 61, 0.12) 0%, transparent 55%),
		radial-gradient(ellipse at 85% 10%, rgba(52, 211, 153, 0.07) 0%, transparent 50%);
}

.hero-content {
	max-width: 780px;
	margin: 0 auto;
}

.hero-kicker {
	margin-bottom: 1rem;
	color: var(--vp-c-brand-1);
	font-family: var(--vp-font-family-mono);
	font-size: 0.85rem;
	letter-spacing: 0.12em;
}

.hero-title {
	margin-bottom: 1.25rem;
	color: var(--vp-c-text-1);
	font-size: 3.4rem;
	font-weight: 700;
	line-height: 1.08;
	letter-spacing: -0.02em;
}

.hero-tagline {
	max-width: 560px;
	margin: 0 auto 2.25rem;
	color: var(--vp-c-text-2);
	font-size: 1.2rem;
	line-height: 1.6;
}

.hero-actions {
	display: flex;
	justify-content: center;
	gap: 1rem;
	flex-wrap: wrap;
}

.hero-pipeline {
	display: block;
	width: 100%;
	max-width: 960px;
	height: auto;
	margin: 3.5rem auto 0;
	border-radius: 14px;
	box-shadow: 0 24px 60px -30px rgba(0, 0, 0, 0.55);
}

@media (max-width: 768px) {
	.hero-section {
		padding: 3.5rem 1rem 1.5rem;
	}

	.hero-title {
		font-size: 2.3rem;
	}

	.hero-tagline {
		font-size: 1.05rem;
	}

	.hero-pipeline {
		margin-top: 2.5rem;
	}
}
</style>
