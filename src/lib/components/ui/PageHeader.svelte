<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		children?: Snippet;
	}

	let { title, children }: Props = $props();
</script>

<div class="app-page-header">
	<h1 class="app-page-title">{title}</h1>
	{#if children}
		<div class="app-page-actions">
			{@render children()}
		</div>
	{/if}
</div>