<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { operationsApi } from '$lib/api/operationsApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import { notificationState, refreshUnreadCount } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { NotificationResponse } from '$lib/types/operations';
	import { getTimeAgo } from '$lib/utils/date';
	import { getNotificationBadge } from '$lib/utils/notification';
	import { readQueryInt, readQueryString, updateQueryParams } from '$lib/utils/queryParams';

	const notifResource = new Resource<NotificationResponse[], void>(async (_, signal) => {
		const list = await operationsApi.getAllNotifications({}, signal);
		void refreshUnreadCount();
		return list;
	});

	let notifications = $derived(notifResource.data ?? []);
	let loading = $derived(notifResource.loading && notifResource.data === null);

	let filterStatus = $derived(readQueryString(page.url.searchParams, 'status', 'all'));
	let currentPage = $derived(readQueryInt(page.url.searchParams, 'page', 1));
	let pageSize = $derived(readQueryInt(page.url.searchParams, 'pageSize', 5));

	let unreadCount = $derived(notifications.filter((n) => !n.isRead).length);

	let filteredNotifications = $derived(
		notifications.filter((n) => {
			if (filterStatus === 'unread') return !n.isRead;
			if (filterStatus === 'read') return n.isRead;
			return true;
		})
	);

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(filteredNotifications.length / pageSize)))
	);

	let paginatedNotifications = $derived(
		filteredNotifications.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void notifResource.load();
		const unsubscribe = subscribeTableSync((silent = true) => notifResource.load(undefined, { silent }));
		return () => {
			unsubscribe();
			notifResource.abort();
		};
	});

	let seenTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenTick) return;
		seenTick = tick;
		untrack(() => notifResource.load(undefined, { silent: true }));
	});

	$effect(() => {
		const err = notifResource.error;
		if (err) {
			untrack(() => {
				void Swal.fire({ icon: 'error', title: 'Gagal Memuat Notifikasi', text: err });
			});
		}
	});

	function setFilter(status: string) {
		void updateQueryParams(page.url, { status, page: 1 }, { status: 'all', page: 1, pageSize: 5 });
	}

	async function handleMarkRead(id: number) {
		try {
			await operationsApi.markNotificationRead(id);
			await refreshUnreadCount();
			notifResource.data = notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal', text: (err as Error).message });
		}
	}

	async function handleMarkAllRead() {
		try {
			await operationsApi.markAllNotificationsRead();
			notificationState.unreadCount = 0;
			notifResource.data = notifications.map((n) => ({ ...n, isRead: true }));
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal', text: (err as Error).message });
		}
	}
</script>

<PageHeader title="Notifikasi">
	{#if unreadCount > 0}
		<button type="button" class="btn btn-sm btn-outline-secondary" onclick={handleMarkAllRead}>
			<i class="fas fa-check-double"></i>Tandai semua dibaca
		</button>
	{/if}
</PageHeader>

<div class="card overflow-hidden">
	<div class="card-header app-card-header">
		<div class="app-segmented app-segmented-text" role="group" aria-label="Filter notifikasi">
			<button
				type="button"
				class={[filterStatus === 'all' && 'active']}
				onclick={() => setFilter('all')}
			>
				Semua <span class="tnum">{notifications.length}</span>
			</button>
			<button
				type="button"
				class={[filterStatus === 'unread' && 'active']}
				onclick={() => setFilter('unread')}
			>
				Belum dibaca <span class="tnum">{unreadCount}</span>
			</button>
			<button
				type="button"
				class={[filterStatus === 'read' && 'active']}
				onclick={() => setFilter('read')}
			>
				Dibaca <span class="tnum">{notifications.length - unreadCount}</span>
			</button>
		</div>
	</div>

	{#if loading}
		<div class="app-empty">
			<span class="spinner-border spinner-border-sm text-primary me-2" role="status"></span>
			Memuat notifikasi...
		</div>
	{:else if filteredNotifications.length === 0}
		<div class="app-empty">Tidak ada notifikasi.</div>
	{:else}
		<div>
			{#each paginatedNotifications as notif (notif.id)}
				{@const badge = getNotificationBadge(notif.type)}
				<div class={['app-notif', !notif.isRead && 'unread']}>
					<div class={['app-icon-box', badge.box]}><i class={['fas', badge.icon]}></i></div>

					<div class="flex-grow-1 min-w-0">
						<div class="d-flex align-items-center gap-2">
							<span class="fw-medium">{notif.title}</span>
							{#if !notif.isRead}
								<span class="app-unread-dot" title="Belum dibaca"></span>
							{/if}
						</div>
						<p class="text-body-secondary mb-1">{notif.message}</p>
					</div>

					<div class="app-notif-meta">
						<span class="cell-sub tnum">{getTimeAgo(notif.createdAt)}</span>
						<div class="d-flex gap-1">
							{#if !notif.isRead}
								<button
									type="button"
									class="btn btn-sm btn-icon btn-outline-secondary"
									title="Tandai dibaca"
									aria-label="Tandai dibaca"
									onclick={() => handleMarkRead(notif.id)}
								>
									<i class="fas fa-check"></i>
								</button>
							{/if}
						</div>
					</div>
				</div>
			{/each}
		</div>

		<Pagination
			totalItems={filteredNotifications.length}
			currentPage={safePage}
			{pageSize}
			itemLabel="notifikasi"
			onPageChange={(p) =>
				updateQueryParams(page.url, { page: p }, { status: 'all', page: 1, pageSize: 5 })}
			onPageSizeChange={(s) =>
				updateQueryParams(page.url, { pageSize: s, page: 1 }, { status: 'all', page: 1, pageSize: 5 })}
		/>
	{/if}
</div>