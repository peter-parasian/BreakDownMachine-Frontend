<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { authApi } from '$lib/api/authApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import { syncBadges } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { UserResponse } from '$lib/types/auth';
	import { formatRoleLabel } from '$lib/utils/constants';
	import { readQueryInt, updateQueryParams } from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { page: 1, pageSize: 5 };
	const verifyResource = new Resource<UserResponse[], void>((_, signal) =>
		authApi.getAllUnverifiedUsers(signal)
	);

	let verifyingId = $state<number | null>(null);
	let unverifiedUsers = $derived(verifyResource.data ?? []);
	let loading = $derived(verifyResource.loading && verifyResource.data === null);
	let currentPage = $derived(readQueryInt(page.url.searchParams, 'page', 1));
	let pageSize = $derived(readQueryInt(page.url.searchParams, 'pageSize', 5));

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(unverifiedUsers.length / pageSize)))
	);
	let paginatedUsers = $derived(
		unverifiedUsers.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void verifyResource.load();
		const unsub = subscribeTableSync(
			async (silent = true) => {
				await verifyResource.load(undefined, { silent });
				if (silent) await syncBadges(auth.user?.role);
			},
			{ isPaused: () => verifyingId !== null }
		);
		return () => {
			unsub();
			verifyResource.abort();
		};
	});

	$effect(() => {
		const err = verifyResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Pengguna', text: err }));
		}
	});

	async function handleVerify(user: UserResponse) {
		verifyingId = user.id;
		try {
			await authApi.updateUserApproval(user.id, {
				isVerified: true,
				role: user.role,
				departmentId: user.departmentId ?? null,
				lineId: user.lineId ?? null
			});
			await syncBadges(auth.user?.role);
			await verifyResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Terverifikasi!',
				text: `Akun ${user.name} (${formatRoleLabel(user.role)}) sekarang aktif.`,
				timer: 1800,
				showConfirmButton: false
			});
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Verifikasi',
				text: (err as Error).message
			});
		} finally {
			verifyingId = null;
		}
	}
</script>

<PageHeader title="Verifikasi Pengguna">
	{#if unverifiedUsers.length > 0}
		<span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">
			{unverifiedUsers.length} menunggu
		</span>
	{/if}
</PageHeader>

<div class="card overflow-hidden">
	<div class="table-responsive">
		<table class="table table-hover app-table">
			<thead>
				<tr>
					<th>Pengguna</th>
					<th>Username</th>
					<th>Role</th>
					<th class="text-end">Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#if loading}
					<tr>
						<td colspan="4" class="app-empty">
							<span
								class="spinner-border spinner-border-sm text-primary me-2"
								role="status"
							></span>
							Memuat data...
						</td>
					</tr>
				{:else if paginatedUsers.length === 0}
					<tr><td colspan="4" class="app-empty">Semua pengguna sudah terverifikasi.</td></tr>
				{:else}
					{#each paginatedUsers as user (user.id)}
						<tr>
							<td>
								<div class="fw-medium">{user.name}</div>
								{#if user.phone}
									<div class="cell-sub tnum">{user.phone}</div>
								{/if}
							</td>
							<td class="text-body-secondary">
								<div>{user.userName}</div>
								{#if user.departmentName}
									<div class="cell-sub">
										{user.departmentName}{user.lineName ? ` · ${user.lineName}` : ''}
									</div>
								{/if}
							</td>
							<td><span class="app-tag app-tag-primary">{formatRoleLabel(user.role)}</span></td>
							<td class="col-actions">
								<button
									type="button"
									class="btn btn-sm btn-primary"
									disabled={verifyingId === user.id}
									onclick={() => handleVerify(user)}
								>
									<i class="fas fa-check"></i>
									{verifyingId === user.id ? 'Memproses...' : 'Verifikasi'}
								</button>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<Pagination
		totalItems={unverifiedUsers.length}
		currentPage={safePage}
		{pageSize}
		itemLabel="pengguna"
		onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
		onPageSizeChange={(s) =>
			updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
	/>
</div>