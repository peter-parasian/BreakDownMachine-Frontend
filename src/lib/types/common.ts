export type ThemeMode = 'light' | 'dark';

export type BadgeTone = 'primary' | 'success' | 'danger' | 'warning';

export interface PagedResponse<T> {
	items: T[];
	page: number;
	pageSize: number;
	totalItems: number;
	totalPages: number;
}

export interface CursorPagedResponse<T> {
	items: T[];
	pageSize: number;
	hasMore: boolean;
	nextCursor: string | null;
}

export interface ToastItem {
	key: number;
	notifId: number | null;
	title: string;
	message: string;
	icon: string;
	tone: BadgeTone;
	targetRoute: string | null;
}