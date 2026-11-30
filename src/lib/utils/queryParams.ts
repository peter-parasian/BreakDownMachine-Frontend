import { goto } from '$app/navigation';

export function readQueryString(searchParams: URLSearchParams, key: string, fallback = ''): string {
	return searchParams.get(key) ?? fallback;
}

export function readQueryInt(
	searchParams: URLSearchParams,
	key: string,
	fallback: number,
	min = 1
): number {
	const raw = searchParams.get(key);
	if (!raw) return fallback;
	const parsed = Number(raw);
	return Number.isInteger(parsed) && parsed >= min ? parsed : fallback;
}

export async function updateQueryParams(
	currentUrl: URL,
	updates: Record<string, string | number | null | undefined>,
	defaults: Record<string, string | number> = {}
): Promise<void> {
	const next = new URLSearchParams(currentUrl.searchParams);
	for (const [key, value] of Object.entries(updates)) {
		const isEmpty = value === undefined || value === null || value === '';
		const isDefault = key in defaults && String(value) === String(defaults[key]);
		if (isEmpty || isDefault) {
			next.delete(key);
		} else {
			next.set(key, String(value));
		}
	}
	const qs = next.toString();
	await goto(qs ? `?${qs}` : currentUrl.pathname, {
		replaceState: true,
		keepFocus: true,
		noScroll: true
	});
}

export function createDebouncedCallback(fn: () => void, delayMs = 300) {
	let timer: ReturnType<typeof setTimeout> | null = null;
	return {
		trigger() {
			if (timer !== null) clearTimeout(timer);
			timer = setTimeout(() => {
				timer = null;
				fn();
			}, delayMs);
		},
		cancel() {
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
		}
	};
}

export function isSafeInternalPath(path: string | null | undefined): path is string {
	if (!path) return false;
	return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\');
}