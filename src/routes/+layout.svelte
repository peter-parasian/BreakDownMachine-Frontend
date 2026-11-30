<script lang="ts">
	import type { Snippet } from 'svelte';
	import 'bootstrap/dist/css/bootstrap.min.css';
	import 'bootstrap/dist/js/bootstrap.bundle.min.js';
	import '@fortawesome/fontawesome-free/css/all.min.css';
	import '../app.css';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();
</script>

{@render children()}