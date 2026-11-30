import { redirect } from '@sveltejs/kit';
import { auth } from '$lib/state/auth.svelte';
import { isSafeInternalPath } from '$lib/utils/queryParams';

export const load = async ({ url }) => {
	await auth.restore();
	if (auth.isLoggedIn) {
		const returnUrl = url.searchParams.get('returnUrl');
		redirect(307, isSafeInternalPath(returnUrl) ? returnUrl : '/');
	}
};