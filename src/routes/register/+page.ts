import { redirect } from '@sveltejs/kit';
import { auth } from '$lib/state/auth.svelte';

export const load = async () => {
	await auth.restore();
	if (auth.isLoggedIn) {
		redirect(307, '/');
	}
};