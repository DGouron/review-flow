<script setup lang="ts">
import { computed, ref } from "vue";
import {
	recordVerdict,
	VERDICT_DIMENSIONS,
	type VerdictDimension,
	type VerdictFinding,
} from "@/modules/review-execution/entities/verdict/verdictRecord.js";
import {
	QUALITY_GRADES,
	type QualityGrade,
} from "@/modules/shared-kernel/entities/reviewVerdict/reviewVerdict.js";

type Severity = VerdictFinding["severity"];
type Ruling = VerdictFinding["ruling"];
type PlaygroundFinding = {
	id: number;
	dimension: VerdictDimension;
	severity: Severity;
	ruling: Ruling;
};

const SEVERITIES: Severity[] = ["blocking", "important", "suggestion", "note"];
const RULINGS: Ruling[] = ["maintained", "withdrawn", "boy-scout", "out-of-scope"];
const DIMENSION_CAPTIONS: Record<VerdictDimension, string> = {
	fiabilite: "Reliability",
	securite: "Security",
	conception: "Design",
	lisibilite: "Readability",
	tests: "Tests",
	sante: "Health",
};
const STARTING_FINDINGS: Omit<PlaygroundFinding, "id">[] = [
	{ dimension: "securite", severity: "blocking", ruling: "withdrawn" },
	{ dimension: "tests", severity: "important", ruling: "maintained" },
	{ dimension: "lisibilite", severity: "suggestion", ruling: "boy-scout" },
	{ dimension: "fiabilite", severity: "note", ruling: "maintained" },
];

let nextId = 0;
const withId = (finding: Omit<PlaygroundFinding, "id">): PlaygroundFinding => ({
	...finding,
	id: nextId++,
});

const findings = ref<PlaygroundFinding[]>(STARTING_FINDINGS.map(withId));
const health = ref<QualityGrade | "">("");

const result = computed(() =>
	recordVerdict({
		findings: findings.value.map(({ dimension, severity, ruling }) => ({
			dimension,
			severity,
			ruling,
		})),
		health: health.value === "" ? undefined : health.value,
	}),
);

function addFinding(): void {
	findings.value.push(withId({ dimension: "conception", severity: "suggestion", ruling: "maintained" }));
}

function removeFinding(id: number): void {
	findings.value = findings.value.filter((finding) => finding.id !== id);
}

function restart(): void {
	findings.value = STARTING_FINDINGS.map(withId);
	health.value = "";
}

const isRetained = (ruling: Ruling): boolean => ruling === "maintained" || ruling === "boy-scout";
</script>

<template>
	<section class="playground" aria-label="Verdict playground">
		<header class="playground-head">
			<span class="tag">// TRY THE VERDICT</span>
			<button type="button" class="ghost" @click="restart">reset</button>
		</header>

		<div class="playground-body">
			<div class="findings">
				<div class="column-head"><span>finding · severity · ruling</span></div>
				<div
					v-for="finding in findings"
					:key="finding.id"
					class="finding"
					:class="{ dropped: !isRetained(finding.ruling) }"
				>
					<select v-model="finding.dimension" aria-label="Dimension">
						<option v-for="dimension in VERDICT_DIMENSIONS" :key="dimension" :value="dimension">
							{{ dimension }}
						</option>
					</select>
					<select
						v-model="finding.severity"
						aria-label="Severity"
						:class="`severity-${finding.severity}`"
					>
						<option v-for="severity in SEVERITIES" :key="severity" :value="severity">
							{{ severity }}
						</option>
					</select>
					<select v-model="finding.ruling" aria-label="Ruling">
						<option v-for="ruling in RULINGS" :key="ruling" :value="ruling">{{ ruling }}</option>
					</select>
					<button
						type="button"
						class="remove"
						aria-label="Remove finding"
						@click="removeFinding(finding.id)"
					>
						×
					</button>
				</div>
				<div class="finding-actions">
					<button type="button" class="ghost" @click="addFinding">+ finding</button>
					<label class="health">
						health
						<select v-model="health" aria-label="Code health grade">
							<option value="">—</option>
							<option v-for="grade in QUALITY_GRADES" :key="grade" :value="grade">{{ grade }}</option>
						</select>
					</label>
				</div>
			</div>

			<div class="outcome">
				<div class="column-head"><span>dimension grades</span><span>overall</span></div>
				<div class="outcome-grid">
					<div class="levels">
						<div v-for="dimension in VERDICT_DIMENSIONS" :key="dimension" class="level">
							<span class="key">{{ dimension }}</span>
							<span class="caption">{{ DIMENSION_CAPTIONS[dimension] }}</span>
							<span class="letter" :class="`grade-${result.levels[dimension]}`">
								{{ result.levels[dimension] }}
							</span>
						</div>
					</div>
					<div class="overall">
						<span class="key">grade</span>
						<span class="letter big" :class="`grade-${result.grade}`">{{ result.grade }}</span>
						<span class="verdict" :class="`verdict-${result.verdict}`">{{ result.verdict }}</span>
					</div>
				</div>
			</div>
		</div>

		<code class="marker">{{ result.marker }}</code>
	</section>
</template>

<style scoped>
.playground {
	--panel: #0b0d12;
	--surface: #12151e;
	--line: #252b3b;
	--line-strong: #2f374b;
	--text: #e6e9f0;
	--muted: #8b93a7;
	--accent: #f4a93d;
	--ok: #34d399;
	--warn: #fbbf24;
	--danger: #f87171;
	container-type: inline-size;
	margin: 1.5rem 0;
	padding: 1.25rem;
	border: 1px solid var(--line);
	border-radius: 14px;
	background: var(--panel);
	color: var(--text);
	font-family: var(--vp-font-family-mono);
	font-size: 0.8rem;
}

.playground-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 1rem;
}

.tag {
	color: var(--accent);
	letter-spacing: 0.08em;
}

.playground-body {
	display: grid;
	grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.3fr);
	gap: 1.25rem;
}

.column-head {
	display: flex;
	justify-content: space-between;
	margin-bottom: 0.5rem;
	color: var(--muted);
	font-size: 0.65rem;
	letter-spacing: 0.1em;
	text-transform: uppercase;
}

.finding {
	display: grid;
	grid-template-columns: 1fr 1fr 1fr auto;
	gap: 0.35rem;
	margin-bottom: 0.4rem;
	padding: 0.35rem;
	border: 1px solid var(--line-strong);
	border-radius: 8px;
	background: var(--surface);
	transition: opacity 0.2s ease;
}

.finding.dropped {
	opacity: 0.45;
}

select {
	width: 100%;
	min-width: 0;
	padding: 0.3rem 0.35rem;
	border: 1px solid var(--line);
	border-radius: 6px;
	background: var(--panel);
	color: var(--text);
	font: inherit;
	cursor: pointer;
}

select:focus-visible,
button:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 1px;
}

.severity-blocking {
	color: var(--danger);
}

.severity-important {
	color: var(--warn);
}

.severity-suggestion,
.severity-note {
	color: var(--ok);
}

button {
	font: inherit;
	cursor: pointer;
}

.remove {
	width: 1.8rem;
	border: 0;
	border-radius: 6px;
	background: transparent;
	color: var(--muted);
	font-size: 1rem;
}

.remove:hover {
	color: var(--danger);
}

.ghost {
	padding: 0.3rem 0.7rem;
	border: 1px solid var(--line-strong);
	border-radius: 6px;
	background: transparent;
	color: var(--text);
}

.ghost:hover {
	border-color: var(--accent);
	color: var(--accent);
}

.finding-actions {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 0.6rem;
}

.health {
	display: flex;
	align-items: center;
	gap: 0.4rem;
	color: var(--muted);
}

.health select {
	width: auto;
}

.outcome-grid {
	display: grid;
	grid-template-columns: 1fr auto;
	gap: 0.5rem;
}

.levels {
	display: grid;
	grid-template-columns: repeat(6, minmax(0, 1fr));
	gap: 0.35rem;
}

.level,
.overall {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 0.55rem 0.2rem;
	border: 1px solid var(--line-strong);
	border-radius: 8px;
	background: var(--surface);
}

.overall {
	min-width: 5.5rem;
}

.key,
.caption {
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.key {
	font-size: 0.62rem;
}

.caption {
	color: var(--muted);
	font-size: 0.6rem;
}

.letter {
	margin-top: 0.6rem;
	font-size: 1.9rem;
	font-weight: 700;
	line-height: 1;
}

.letter.big {
	font-size: 2.4rem;
}

.grade-A,
.grade-B {
	color: var(--ok);
}

.grade-C {
	color: var(--warn);
}

.grade-D,
.grade-E {
	color: var(--danger);
}

.verdict {
	margin-top: 0.5rem;
	padding: 0.1rem 0.5rem;
	border-radius: 999px;
	font-size: 0.75rem;
}

.verdict-ready {
	background: rgba(52, 211, 153, 0.14);
	color: var(--ok);
}

.verdict-changes {
	background: rgba(248, 113, 113, 0.14);
	color: var(--danger);
}

.marker {
	display: block;
	margin-top: 1rem;
	padding: 0.6rem 0.75rem;
	overflow-x: auto;
	border: 1px solid var(--line);
	border-radius: 8px;
	background: var(--surface);
	color: var(--muted);
	font-size: 0.7rem;
	white-space: nowrap;
}

@container (max-width: 860px) {
	.playground-body {
		grid-template-columns: 1fr;
	}
}

@container (max-width: 520px) {
	.outcome-grid {
		grid-template-columns: 1fr;
	}

	.levels {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.finding {
		grid-template-columns: 1fr 1fr;
	}
}
</style>
