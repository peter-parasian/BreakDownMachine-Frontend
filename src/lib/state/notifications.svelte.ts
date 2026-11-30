import { authApi } from '$lib/api/authApi';
import { operationsApi } from '$lib/api/operationsApi';
import type { UserRole } from '$lib/types/auth';
import type { ToastItem } from '$lib/types/common';
import type { NotificationResponse } from '$lib/types/operations';
import { getNotificationBadge, resolveNotificationTargetRoute } from '$lib/utils/notification';

export const NOTIFICATION_TOAST_DURATION_MS = 20_000;
const NOTIF_POLL_INTERVAL_MS = 10_000;
const NOTIF_POLL_PAGE_SIZE = 20;
const NOTIF_MAX_TOASTS_PER_POLL = 4;
const NOTIF_MAX_VISIBLE_TOASTS = 5;

class NotificationState {
	unreadCount = $state(0);
	unverifiedCount = $state(0);
	toasts = $state<ToastItem[]>([]);
	notificationTick = $state(0);

	reset() {
		this.unreadCount = 0;
		this.unverifiedCount = 0;
		this.toasts = [];
	}
}

export const notificationState = new NotificationState();

let toastSeq = 0;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let detachVisibilityListener: (() => void) | null = null;
let lastSeenNotificationId: number | null = null;
let pollSession = 0;
let pollInFlight = false;

export function pushToast(toast: Omit<ToastItem, 'key'>): number {
	const key = ++toastSeq;
	notificationState.toasts.push({ key, ...toast });
	while (notificationState.toasts.length > NOTIF_MAX_VISIBLE_TOASTS) {
		notificationState.toasts.shift();
	}
	setTimeout(() => dismissToast(key), NOTIFICATION_TOAST_DURATION_MS);
	return key;
}

export function dismissToast(key: number) {
	const index = notificationState.toasts.findIndex((t) => t.key === key);
	if (index !== -1) {
		notificationState.toasts.splice(index, 1);
	}
}

export async function refreshUnreadCount() {
	try {
		const res = await operationsApi.getUnreadCount();
		notificationState.unreadCount = res?.unreadCount ?? 0;
	} catch {
		// Abaikan kegagalan sementara polling badge
	}
}

export async function syncBadges(role: UserRole | undefined) {
	if (!role) return;
	if (role === 'SuperAdmin') {
		try {
			const res = await authApi.getUsers({ isVerified: false, page: 1, pageSize: 1 });
			notificationState.unverifiedCount = res?.totalItems ?? 0;
		} catch {
			// Abaikan kegagalan sementara
		}
	} else if (role !== 'Admin') {
		await refreshUnreadCount();
	}
}

function toastFromNotification(n: NotificationResponse, role: UserRole | undefined): Omit<ToastItem, 'key'> {
	const badge = getNotificationBadge(n.type);
	return {
		notifId: n.id,
		title: n.title,
		message: n.message,
		icon: badge.icon,
		tone: badge.tone,
		targetRoute: resolveNotificationTargetRoute(n, role)
	};
}

function isTabVisible(): boolean {
	return typeof document === 'undefined' || document.visibilityState === 'visible';
}

async function pollNotifications(session: number, getRole: () => UserRole | undefined) {
	if (pollInFlight) return;
	pollInFlight = true;
	try {
		const role = getRole();
		if (!role || role === 'Admin') return;

		if (role === 'SuperAdmin') {
			const res = await authApi.getUsers({ isVerified: false, page: 1, pageSize: 1 });
			if (session !== pollSession) return;
			notificationState.unverifiedCount = res?.totalItems ?? notificationState.unverifiedCount;
			return;
		}

		const [countRes, listRes] = await Promise.all([
			operationsApi.getUnreadCount(),
			operationsApi.getNotifications({ isRead: false, pageSize: NOTIF_POLL_PAGE_SIZE })
		]);

		if (session !== pollSession) return;

		notificationState.unreadCount = countRes?.unreadCount ?? notificationState.unreadCount;
		const items = listRes?.items || [];
		const maxId = items.reduce((max, n) => Math.max(max, n.id), 0);

		if (lastSeenNotificationId === null) {
			lastSeenNotificationId = maxId;
			return;
		}

		const fresh = items.filter((n) => n.id > lastSeenNotificationId!).sort((a, b) => a.id - b.id);
		if (fresh.length === 0) return;

		lastSeenNotificationId = Math.max(lastSeenNotificationId, maxId);
		const shown = fresh.slice(-NOTIF_MAX_TOASTS_PER_POLL);
		const hidden = fresh.length - shown.length;
		if (hidden > 0) {
			pushToast({
				notifId: null,
				title: `${hidden} notifikasi lainnya`,
				message: 'Buka halaman Notifikasi untuk melihat semuanya.',
				icon: 'fa-bell',
				tone: 'primary',
				targetRoute: '/notifications'
			});
		}
		for (const n of shown) {
			pushToast(toastFromNotification(n, role));
		}
		notificationState.notificationTick += 1;
	} catch {
		// Abaikan error jaringan sementara saat polling
	} finally {
		pollInFlight = false;
	}
}

export function startNotificationPolling(getRole: () => UserRole | undefined): () => void {
	stopNotificationPolling();
	const session = ++pollSession;
	lastSeenNotificationId = null;
	pollInFlight = false;

	const schedule = () => {
		if (pollTimer !== null) return;
		pollTimer = setInterval(() => {
			if (isTabVisible()) void pollNotifications(session, getRole);
		}, NOTIF_POLL_INTERVAL_MS);
	};

	const unschedule = () => {
		if (pollTimer !== null) {
			clearInterval(pollTimer);
			pollTimer = null;
		}
	};

	const onVisibilityChange = () => {
		if (isTabVisible()) {
			void pollNotifications(session, getRole);
			schedule();
		} else {
			unschedule();
		}
	};

	document.addEventListener('visibilitychange', onVisibilityChange);
	detachVisibilityListener = () =>
		document.removeEventListener('visibilitychange', onVisibilityChange);

	if (isTabVisible()) {
		void pollNotifications(session, getRole);
		schedule();
	}

	return stopNotificationPolling;
}

export function stopNotificationPolling() {
	pollSession += 1;
	if (pollTimer !== null) {
		clearInterval(pollTimer);
		pollTimer = null;
	}
	if (detachVisibilityListener) {
		detachVisibilityListener();
		detachVisibilityListener = null;
	}
}