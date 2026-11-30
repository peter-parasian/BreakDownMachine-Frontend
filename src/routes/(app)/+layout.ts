import { redirect } from '@sveltejs/kit';
import { auth } from '$lib/state/auth.svelte';

export const load = async ({ url }) => {
	await auth.restore();
	if (!auth.isLoggedIn) {
		redirect(307, `/login?returnUrl=${encodeURIComponent(url.pathname + url.search)}`);
	}
	if (!auth.canAccessPath(url.pathname)) {
		redirect(307, '/');
	}
};