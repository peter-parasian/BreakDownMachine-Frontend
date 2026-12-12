<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import NotificationToasts from '$lib/components/shell/NotificationToasts.svelte';
	import Sidebar from '$lib/components/shell/Sidebar.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import { notificationState, startNotificationPolling } from '$lib/state/notifications.svelte';
	import { themeState } from '$lib/state/theme.svelte';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();

	const routeMeta: Record<string, { section: string; title: string }> = {
		'/': { section: 'Workspace', title: 'Home' },
		'/dashboard': { section: 'Analitik', title: 'Dashboard' },
		'/notifications': { section: 'Komunikasi', title: 'Notifikasi' },
		'/tracking': { section: 'Operasional', title: 'Pelacakan Kasus' },
		'/admin/business-units': { section: 'Administrasi', title: 'Unit Bisnis' },
		'/admin/production-lines': { section: 'Administrasi', title: 'Lini Produksi' },
		'/admin/machines': { section: 'Administrasi', title: 'Mesin' },
		'/admin/users': { section: 'Administrasi', title: 'Manajemen User' },
		'/admin/verify-users': { section: 'Administrasi', title: 'Verifikasi Pengguna' },
		'/production/report': { section: 'Produksi', title: 'Lapor Kerusakan' },
		'/production/repair-schedules': { section: 'Produksi', title: 'Mesin Rusak' },
		'/maintenance/pending-approvals': { section: 'Maintenance', title: 'Jadwal Perbaikan' },
		'/maintenance/kyt-reviews': { section: 'Maintenance', title: 'Persetujuan KYT' },
		'/maintenance/completed-repairs': { section: 'Maintenance', title: 'Perbaikan Selesai' }
	};

	let currentMeta = $derived(routeMeta[page.url.pathname] || routeMeta['/']);
	let pollKey = $derived.by(() => {
		const user = auth.user;
		if (!auth.isLoggedIn || !user?.role || user.role === 'Admin') return null;
		return `${user.id}:${user.role}`;
	});

	$effect(() => {
		if (!pollKey) return;
		return untrack(() => startNotificationPolling(() => auth.user?.role));
	});
</script>

<div class="d-flex min-vh-100 bg-body-tertiary">
	<Sidebar />

	<div class="flex-grow-1 d-flex flex-column min-w-0">
		<header class="app-header">
			<div class="d-flex align-items-center gap-3 min-w-0">
				<button
					type="button"
					class="btn btn-sm btn-icon btn-outline-secondary d-lg-none"
					data-bs-toggle="offcanvas"
					data-bs-target="#appSidebar"
					aria-controls="appSidebar"
					aria-label="Buka navigasi"
				>
					<i class="fas fa-bars"></i>
				</button>

				<nav aria-label="breadcrumb" class="min-w-0">
					<ol class="breadcrumb app-breadcrumb">
						<li class="breadcrumb-item">{currentMeta.section}</li>
						<li class="breadcrumb-item active text-truncate" aria-current="page">
							{currentMeta.title}
						</li>
					</ol>
				</nav>
			</div>

			<div class="d-flex align-items-center gap-2 flex-shrink-0">
				{#if !auth.isAdminRole}
					<a
						href="/notifications"
						class="btn btn-sm btn-icon btn-outline-secondary position-relative"
						title="Notifikasi"
						aria-label="Notifikasi"
					>
						<i class="fas fa-bell"></i>
						{#if notificationState.unreadCount > 0}
							<span class="app-count app-count-float">{notificationState.unreadCount}</span>
						{/if}
					</a>
				{/if}

				<ThemeToggle theme={themeState.mode} onchange={(m) => themeState.set(m)} />
			</div>
		</header>

		<main class="app-main">
			<div class="app-container">
				{@render children()}
			</div>
		</main>
	</div>
</div>

<NotificationToasts />