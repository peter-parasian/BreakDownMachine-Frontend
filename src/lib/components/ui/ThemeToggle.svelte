<script lang="ts">
	import type { ThemeMode } from '$lib/types/common';

	interface Props {
		theme: ThemeMode;
		onchange: (mode: ThemeMode) => void;
	}

	let { theme, onchange }: Props = $props();
</script>

<div class="app-segmented" role="group" aria-label="Tema tampilan">
	<button
		type="button"
		class={[theme === 'light' && 'active']}
		aria-pressed={theme === 'light'}
		title="Tema terang"
		aria-label="Tema terang"
		onclick={() => onchange('light')}
	>
		<i class="fas fa-sun"></i>
	</button>
	<button
		type="button"
		class={[theme === 'dark' && 'active']}
		aria-pressed={theme === 'dark'}
		title="Tema gelap"
		aria-label="Tema gelap"
		onclick={() => onchange('dark')}
	>
		<i class="fas fa-moon"></i>
	</button>
</div>