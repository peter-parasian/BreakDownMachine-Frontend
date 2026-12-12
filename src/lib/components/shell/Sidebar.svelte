<script lang="ts">
	import { page } from '$app/state';
	import { Offcanvas } from 'bootstrap';
	import { auth } from '$lib/state/auth.svelte';
	import { notificationState } from '$lib/state/notifications.svelte';
	import { formatRoleLabel } from '$lib/utils/constants';

	let sidebarEl = $state<HTMLElement | null>(null);

	let user = $derived(auth.user);
	let role = $derived(user?.role || 'Guest');
	let isAdminRole = $derived(auth.isAdminRole);
	let currentPath = $derived(page.url.pathname);

	function closeOffcanvas() {
		if (sidebarEl) {
			Offcanvas.getInstance(sidebarEl)?.hide();
		}
	}

	function getInitials(name = ''): string {
		return name
			.split(' ')
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() || '')
			.join('');
	}
</script>

{#snippet navItem(href: string, icon: string, label: string, count: number, countClass: string)}
	{@const isActive = currentPath === href}
	<li>
		<a
			{href}
			class={['app-nav-link', isActive && 'active']}
			aria-current={isActive ? 'page' : undefined}
			onclick={closeOffcanvas}
		>
			<i class={['fas', icon]}></i>
			<span class="flex-grow-1 text-truncate">{label}</span>
			{#if count > 0}
				<span class={['app-count', countClass]}>{count}</span>
			{/if}
		</a>
	</li>
{/snippet}

<aside
	bind:this={sidebarEl}
	id="appSidebar"
	tabindex="-1"
	class="app-sidebar offcanvas-lg offcanvas-start d-flex flex-column bg-body border-end"
>
	<div class="app-sidebar-brand">
		<div class="app-logo"><i class="fas fa-microchip"></i></div>
		<div class="min-w-0">
			<div class="app-brand-name">BreakDownMachine</div>
			<div class="app-brand-sub">Maintenance OS</div>
		</div>
		<button
			type="button"
			class="btn-close d-lg-none ms-auto"
			data-bs-dismiss="offcanvas"
			data-bs-target="#appSidebar"
			aria-label="Tutup menu"
		></button>
	</div>

	<div class="app-safety">
		<i class="fas fa-hard-hat"></i>
		<span>Gunakan APD lengkap!</span>
	</div>

	<nav class="app-sidebar-nav" aria-label="Navigasi utama">
		{#if user}
			<div class="app-nav-label">Menu</div>
			<ul class="app-nav-list">
				{@render navItem('/', 'fa-home', 'Home', 0, '')}
				{#if !isAdminRole}
					{@render navItem('/dashboard', 'fa-chart-line', 'Dashboard', 0, '')}
					{@render navItem(
						'/notifications',
						'fa-bell',
						'Notifikasi',
						notificationState.unreadCount,
						''
					)}
				{/if}
			</ul>

			{#if isAdminRole}
				<div class="app-nav-label">Administrasi</div>
				<ul class="app-nav-list">
					{@render navItem('/admin/business-units', 'fa-building', 'Unit Bisnis', 0, '')}
					{@render navItem('/admin/production-lines', 'fa-industry', 'Lini Produksi', 0, '')}
					{@render navItem('/admin/machines', 'fa-cogs', 'Mesin', 0, '')}
					{#if role === 'SuperAdmin'}
						{@render navItem('/admin/users', 'fa-users-cog', 'Manajemen User', 0, '')}
						{@render navItem(
							'/admin/verify-users',
							'fa-user-check',
							'Verifikasi Pengguna',
							notificationState.unverifiedCount,
							'app-count-warning'
						)}
					{/if}
				</ul>
			{:else}
				<div class="app-nav-label">Operasional</div>
				<ul class="app-nav-list">
					{#if role === 'LeaderProduction'}
						{@render navItem('/production/report', 'fa-file-signature', 'Lapor Kerusakan', 0, '')}
					{/if}
					{#if role === 'ManagerProduction'}
						{@render navItem('/production/repair-schedules', 'fa-tools', 'Mesin Rusak', 0, '')}
					{/if}
					{#if role === 'LeaderMaintenance'}
						{@render navItem(
							'/maintenance/pending-approvals',
							'fa-calendar-alt',
							'Jadwal Perbaikan',
							0,
							''
						)}
						{@render navItem(
							'/maintenance/completed-repairs',
							'fa-check-circle',
							'Perbaikan Selesai',
							0,
							''
						)}
					{/if}
					{#if role === 'ManagerMaintenance'}
						{@render navItem('/maintenance/kyt-reviews', 'fa-tasks', 'Persetujuan KYT', 0, '')}
					{/if}
					{#if role === 'LeaderProduction' || role === 'ManagerProduction' || role === 'LeaderMaintenance' || role === 'ManagerMaintenance'}
						{@render navItem('/tracking', 'fa-route', 'Pelacakan Kasus', 0, '')}
					{/if}
				</ul>
			{/if}
		{/if}
	</nav>

	{#if user}
		<div class="app-sidebar-user mt-auto">
			<div class="app-avatar">{getInitials(user.name)}</div>
			<div class="min-w-0 flex-grow-1 lh-sm">
				<div class="fw-medium text-truncate">{user.name}</div>
				<div class="cell-sub text-truncate">{formatRoleLabel(role)}</div>
			</div>
			<button
				type="button"
				class="btn btn-sm btn-icon btn-outline-secondary flex-shrink-0"
				onclick={() => auth.logout()}
				title="Keluar"
				aria-label="Keluar"
			>
				<i class="fas fa-sign-out-alt"></i>
			</button>
		</div>
	{/if}
</aside>