<script setup lang="ts">
import { computed, ref } from "vue";
import LoopVideo from "./LoopVideo.vue";

type View = { id: string; tab: string; caption: string };

const views: View[] = [
	{
		id: "queue",
		tab: "Reviews",
		caption: "Triage 100+ pull requests from the keyboard. Brief and Ember one click away.",
	},
	{
		id: "tribunal",
		tab: "Courtroom",
		caption: "Seven roles audit, contradict and rule. Replay any hearing in 3D.",
	},
	{
		id: "team",
		tab: "Team",
		caption: "Where the flow stalls and what to fix. No individual scorecards.",
	},
	{
		id: "stats",
		tab: "Stats",
		caption: "Activity, grades and bugs caught, per project.",
	},
];

const activeId = ref(views[0].id);
const active = computed(() => views.find((view) => view.id === activeId.value) ?? views[0]);
</script>

<template>
	<section class="showcase">
		<div class="tabs" role="tablist" aria-label="Dashboard views">
			<button
				v-for="view in views"
				:key="view.id"
				type="button"
				role="tab"
				class="tab"
				:class="{ active: view.id === activeId }"
				:aria-selected="view.id === activeId"
				@click="activeId = view.id"
			>
				{{ view.tab }}
			</button>
		</div>
		<LoopVideo :key="active.id" :name="active.id" :label="active.caption" />
		<p class="caption">{{ active.caption }}</p>
	</section>
</template>

<style scoped>
.showcase {
	max-width: 1100px;
	margin: 0 auto;
	padding: 2rem 1.5rem 3rem;
}

.tabs {
	display: flex;
	justify-content: center;
	gap: 0.35rem;
	flex-wrap: wrap;
}

.tab {
	padding: 0.45rem 1rem;
	border: 1px solid var(--vp-c-divider);
	border-radius: 999px;
	background: transparent;
	color: var(--vp-c-text-2);
	font-family: var(--vp-font-family-mono);
	font-size: 0.85rem;
	cursor: pointer;
	transition: color 0.2s ease, border-color 0.2s ease;
}

.tab:hover {
	color: var(--vp-c-text-1);
}

.tab.active {
	border-color: var(--vp-c-brand-1);
	color: var(--vp-c-brand-1);
}

.tab:focus-visible {
	outline: 2px solid var(--vp-c-brand-1);
	outline-offset: 2px;
}

.caption {
	margin: 0;
	color: var(--vp-c-text-2);
	text-align: center;
}

@media (max-width: 640px) {
	.showcase {
		padding: 1.5rem 1rem 2rem;
	}
}
</style>
