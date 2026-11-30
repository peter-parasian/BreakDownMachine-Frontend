<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		colClass: string;
		footerText: string;
		children: Snippet;
	}

	let { colClass, footerText, children }: Props = $props();
</script>

<div class={[colClass, 'd-none d-lg-flex flex-column justify-content-between p-5 bg-dark text-white']}>
	<div class="d-flex align-items-center gap-2">
		<div class="app-logo"><i class="fas fa-microchip"></i></div>
		<span class="fw-semibold">BreakDownMachine</span>
	</div>

	{@render children()}

	<div class="small text-white-50">{footerText}</div>
</div>