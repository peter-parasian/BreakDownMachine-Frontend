import type { AuthResponse } from '$lib/types/auth';
import type { CursorPagedResponse, PagedResponse } from '$lib/types/common';
import { notifyDataChanged } from '$lib/state/sync.svelte';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const NON_SYNC_MUTATION_PATHS = new Set([
	'/api/v1/auth/login',
	'/api/v1/auth/register',
	'/api/v1/auth/refresh',
	'/api/v1/auth/logout',
	'/api/v1/notifications/read-all'
]);

export class ApiError extends Error {
	constructor(
		public status: number,
		message: string,
		public errors?: Record<string, string[]>
	) {
		super(message);
	}
}

let accessTokenProvider: () => string | null = () => null;
let tokenRefreshedHandler: (authData: AuthResponse) => void = () => {};
let unauthorizedHandler: () => void = () => {};

export function configureApiAuth(handlers: {
	getAccessToken: () => string | null;
	onTokenRefreshed: (authData: AuthResponse) => void;
	onUnauthorized: () => void;
}) {
	accessTokenProvider = handlers.getAccessToken;
	tokenRefreshedHandler = handlers.onTokenRefreshed;
	unauthorizedHandler = handlers.onUnauthorized;
}

function buildQueryString(params: Record<string, unknown> = {}): string {
	const searchParams = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined && value !== null && value !== '') {
			searchParams.set(key, String(value));
		}
	}
	const qs = searchParams.toString();
	return qs ? `?${qs}` : '';
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
	let message = `Permintaan gagal (${response.status})`;
	let errors: Record<string, string[]> | undefined;
	try {
		const contentType = response.headers.get('content-type') || '';
		if (contentType.includes('application/json') || contentType.includes('application/problem+json')) {
			const data = await response.json();
			if (data?.errors && typeof data.errors === 'object') {
				errors = data.errors;
				const validationMessages = Object.values(data.errors).flat().filter(Boolean) as string[];
				if (validationMessages.length > 0) {
					message = validationMessages.join(' ');
				} else if (data.detail || data.title) {
					message = data.detail || data.title;
				}
			} else if (data?.detail) {
				message = data.detail;
			} else if (data?.title) {
				message = data.title;
			} else if (data?.message) {
				message = data.message;
			}
		} else {
			const text = await response.text();
			if (text) message = text;
		}
	} catch {
		// Abaikan error parsing respons non-JSON
	}
	return new ApiError(response.status, message, errors);
}

let refreshPromise: Promise<AuthResponse | null> | null = null;

export async function performTokenRefresh(customFetch?: typeof fetch): Promise<AuthResponse | null> {
	if (refreshPromise) return refreshPromise;
	const doFetch = customFetch ?? fetch;

	refreshPromise = (async () => {
		try {
			const res = await doFetch(`${BASE_URL}/api/v1/auth/refresh`, {
				method: 'POST',
				headers: {
					Accept: 'application/json',
					'Content-Type': 'application/json',
					'X-Client-Type': 'web'
				},
				credentials: 'include',
				body: JSON.stringify({})
			});
			if (!res.ok) return null;
			const data = (await res.json()) as AuthResponse;
			tokenRefreshedHandler(data);
			return data;
		} catch {
			return null;
		} finally {
			refreshPromise = null;
		}
	})();

	return refreshPromise;
}

export interface ApiRequestOptions {
	method?: string;
	body?: unknown;
	query?: Record<string, unknown>;
	auth?: boolean;
	retryOn401?: boolean;
	signal?: AbortSignal;
	fetch?: typeof fetch;
}

export async function api<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
	const {
		method = 'GET',
		body,
		query,
		auth = true,
		retryOn401 = true,
		signal,
		fetch: customFetch
	} = options;

	const doFetch = customFetch ?? fetch;
	const url = `${BASE_URL}${path}${buildQueryString(query)}`;
	const headers: Record<string, string> = {
		Accept: 'application/json',
		'X-Client-Type': 'web'
	};

	if (body !== undefined) {
		headers['Content-Type'] = 'application/json';
	}

	const currentToken = accessTokenProvider();
	if (auth && currentToken) {
		headers.Authorization = `Bearer ${currentToken}`;
	}

	let response: Response;
	try {
		response = await doFetch(url, {
			method,
			headers,
			credentials: 'include',
			cache: 'no-store',
			signal,
			body: body !== undefined ? JSON.stringify(body) : undefined
		});
	} catch (err) {
		if ((err as Error).name === 'AbortError') throw err;
		throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.');
	}

	if (response.status === 401 && auth && retryOn401) {
		const refreshed = await performTokenRefresh(doFetch);
		if (refreshed) {
			return api<T>(path, { ...options, retryOn401: false });
		}
		unauthorizedHandler();
		throw new ApiError(401, 'Sesi Anda telah berakhir. Silakan login kembali.');
	}

	if (!response.ok) {
		throw await parseErrorResponse(response);
	}

	const normalizedMethod = method.toUpperCase();
	if (
		normalizedMethod !== 'GET' &&
		!NON_SYNC_MUTATION_PATHS.has(path) &&
		!/^\/api\/v1\/notifications\/\d+\/read$/.test(path)
	) {
		notifyDataChanged('local');
	}

	if (response.status === 204) {
		return null as T;
	}

	const contentType = response.headers.get('content-type') || '';
	if (contentType.includes('application/json')) {
		return (await response.json()) as T;
	}
	return null as T;
}

export interface DownloadResponse {
	blob: Blob;
	filename: string;
}

function extractFilenameFromHeader(contentDisposition: string | null, fallback: string): string {
	if (!contentDisposition) return fallback;

	const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
	if (utf8Match?.[1]) {
		try {
			return decodeURIComponent(utf8Match[1].trim());
		} catch {
			// Lanjut ke fallback standar
		}
	}

	const standardMatch = /filename="?([^";]+)"?/i.exec(contentDisposition);
	if (standardMatch?.[1]) {
		return standardMatch[1].trim();
	}

	return fallback;
}

export async function apiDownload(
	path: string,
	options: Omit<ApiRequestOptions, 'body'> & { fallbackFilename?: string } = {}
): Promise<DownloadResponse> {
	const {
		method = 'GET',
		query,
		auth = true,
		retryOn401 = true,
		signal,
		fetch: customFetch,
		fallbackFilename = 'export.xlsx'
	} = options;

	const doFetch = customFetch ?? fetch;
	const url = `${BASE_URL}${path}${buildQueryString(query)}`;
	const headers: Record<string, string> = {
		Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json',
		'X-Client-Type': 'web'
	};

	const currentToken = accessTokenProvider();
	if (auth && currentToken) {
		headers.Authorization = `Bearer ${currentToken}`;
	}

	const response = await doFetch(url, {
		method,
		headers,
		credentials: 'include',
		cache: 'no-store',
		signal
	});

	if (response.status === 401 && auth && retryOn401) {
		const refreshed = await performTokenRefresh(doFetch);
		if (refreshed) {
			return apiDownload(path, { ...options, retryOn401: false });
		}
		unauthorizedHandler();
		throw new ApiError(401, 'Sesi Anda telah berakhir. Silakan login kembali.');
	}

	if (!response.ok) {
		throw await parseErrorResponse(response);
	}

	const blob = await response.blob();
	const filename = extractFilenameFromHeader(
		response.headers.get('content-disposition'),
		fallbackFilename
	);

	return { blob, filename };
}

export async function fetchAllPagedItems<T>(
	fetcher: (query: Record<string, unknown>) => Promise<PagedResponse<T>>,
	baseParams: Record<string, unknown> = {},
	maxPages = 10
): Promise<T[]> {
	const allItems: T[] = [];
	let currentPage = 1;
	while (currentPage <= maxPages) {
		const res = await fetcher({ ...baseParams, page: currentPage, pageSize: 100 });
		const items = res?.items || [];
		allItems.push(...items);
		if (!res || currentPage >= (res.totalPages || 1) || items.length === 0) {
			break;
		}
		currentPage += 1;
	}
	return allItems;
}

export async function fetchAllCursorItems<T>(
	fetcher: (query: Record<string, unknown>) => Promise<CursorPagedResponse<T>>,
	baseParams: Record<string, unknown> = {},
	maxPages = 5
): Promise<T[]> {
	const allItems: T[] = [];
	let cursor: string | undefined = undefined;
	let pageCount = 0;
	while (pageCount < maxPages) {
		const res = await fetcher({ ...baseParams, pageSize: 100, cursor });
		const items = res?.items || [];
		allItems.push(...items);
		pageCount += 1;
		if (!res?.hasMore || !res?.nextCursor || items.length === 0) {
			break;
		}
		cursor = res.nextCursor;
	}
	return allItems;
}