import { goto } from '$app/navigation';
import { authApi } from '$lib/api/authApi';
import { configureApiAuth, performTokenRefresh } from '$lib/api/client';
import type { UserResponse, UserRole } from '$lib/types/auth';
import { isSafeInternalPath } from '$lib/utils/queryParams';
import {
	notificationState,
	stopNotificationPolling,
	syncBadges
} from './notifications.svelte';

class AuthState {
	accessToken = $state<string | null>(null);
	user = $state.raw<UserResponse | null>(null);
	isLoggedIn = $derived(this.user !== null && this.accessToken !== null);
	isAdminRole = $derived(this.user?.role === 'Admin' || this.user?.role === 'SuperAdmin');

	#restored = false;
	#restorePromise: Promise<void> | null = null;

	constructor() {
		configureApiAuth({
			getAccessToken: () => this.accessToken,
			onTokenRefreshed: (authData) => {
				this.accessToken = authData.accessToken;
				if (authData.user) {
					this.user = authData.user;
				}
			},
			onUnauthorized: () => {
				this.clear();
				if (typeof window !== 'undefined') {
					const current = `${window.location.pathname}${window.location.search}`;
					const returnUrl =
						current !== '/login' && current !== '/register' && isSafeInternalPath(current)
							? `?returnUrl=${encodeURIComponent(current)}`
							: '';
					void goto(`/login${returnUrl}`);
				}
			}
		});
	}

	async restore(): Promise<void> {
		if (this.#restored) return;
		if (this.#restorePromise) return this.#restorePromise;

		this.#restorePromise = (async () => {
			try {
				const refreshed = await performTokenRefresh();
				if (refreshed?.accessToken && refreshed?.user) {
					this.accessToken = refreshed.accessToken;
					this.user = refreshed.user;
					await syncBadges(refreshed.user.role);
				} else {
					this.accessToken = null;
					this.user = null;
				}
			} finally {
				this.#restored = true;
				this.#restorePromise = null;
			}
		})();

		return this.#restorePromise;
	}

	async login(userName: string, password: string): Promise<UserResponse> {
		const data = await authApi.login({ userName, password });
		if (!data?.accessToken || !data.user) {
			throw new Error('Respons login dari server tidak valid.');
		}
		this.accessToken = data.accessToken;
		this.user = data.user;
		this.#restored = true;
		await syncBadges(data.user.role);
		return data.user;
	}

	async refreshUser(): Promise<UserResponse | null> {
		const me = await authApi.getMe();
		if (me) {
			this.user = me;
		}
		return me;
	}

	clear() {
		stopNotificationPolling();
		this.accessToken = null;
		this.user = null;
		this.#restored = true;
		notificationState.reset();
	}

	async logout() {
		try {
			await authApi.logout();
		} catch {
			// Tetap bersihkan sesi lokal meskipun request logout gagal
		} finally {
			this.clear();
			await goto('/login');
		}
	}

	canAccessPath(pathname: string): boolean {
		const role: UserRole | undefined = this.user?.role;
		if (!role) return false;
		if (pathname === '/' || pathname === '') return true;

		const isAdmin = role === 'Admin' || role === 'SuperAdmin';
		if (pathname === '/dashboard' || pathname === '/notifications') return !isAdmin;
		if (pathname === '/tracking') {
			return (
				role === 'LeaderProduction' ||
				role === 'ManagerProduction' ||
				role === 'LeaderMaintenance' ||
				role === 'ManagerMaintenance'
			);
		}
		if (
			pathname === '/admin/business-units' ||
			pathname === '/admin/production-lines' ||
			pathname === '/admin/machines'
		) {
			return isAdmin;
		}
		if (pathname === '/admin/users' || pathname === '/admin/verify-users') {
			return role === 'SuperAdmin';
		}
		if (pathname === '/production/report') return role === 'LeaderProduction';
		if (pathname === '/production/repair-schedules') return role === 'ManagerProduction';
		if (pathname === '/maintenance/pending-approvals' || pathname === '/maintenance/completed-repairs') {
			return role === 'LeaderMaintenance';
		}
		if (pathname === '/maintenance/kyt-reviews') return role === 'ManagerMaintenance';
		return true;
	}
}

export const auth = new AuthState();