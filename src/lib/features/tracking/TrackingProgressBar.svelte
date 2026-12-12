<script lang="ts">
	import { TRACKING_MACRO_STEPS, getTrackingStageMeta } from '$lib/utils/constants';

	interface Props {
		currentStage: string;
		stepNumber: number;
		totalSteps?: number;
		showLabels?: boolean;
	}

	let { currentStage, stepNumber, totalSteps = 5, showLabels = false }: Props = $props();

	let meta = $derived(getTrackingStageMeta(currentStage));
	let isComplete = $derived(currentStage === 'Selesai');

	function getSegmentState(step: number): 'is-done' | 'is-active' | 'is-rejected' | '' {
		if (isComplete) return 'is-done';
		if (step < stepNumber) return 'is-done';
		if (step === stepNumber) {
			return meta.isRejected ? 'is-rejected' : 'is-active';
		}
		return '';
	}
</script>

{#if showLabels}
	<div class="app-step-nodes" role="img" aria-label="Tahap {stepNumber} dari {totalSteps}">
		{#each TRACKING_MACRO_STEPS as item (item.step)}
			{@const stateClass = getSegmentState(item.step)}
			<div class={['app-step-node', item.step === stepNumber && 'is-current']}>
				<div class={['app-stepper-bar', stateClass]}></div>
				<div class="app-step-node-label">
					<span class="tnum">{item.step}.</span>
					{item.label}
				</div>
			</div>
		{/each}
	</div>
{:else}
	<div
		class="app-stepper"
		style="min-width: 6.5rem;"
		role="img"
		aria-label="Tahap {stepNumber} dari {totalSteps}"
	>
		{#each TRACKING_MACRO_STEPS as item (item.step)}
			<span class={['app-stepper-bar', getSegmentState(item.step)]}></span>
		{/each}
	</div>
{/if}