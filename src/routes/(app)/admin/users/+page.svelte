<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { authApi } from '$lib/api/authApi';
	import { masterApi } from '$lib/api/masterApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import AddUserModal from '$lib/features/admin/AddUserModal.svelte';
	import EditUserModal from '$lib/features/admin/EditUserModal.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import { syncBadges } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { UserResponse } from '$lib/types/auth';
	import type { DepartmentResponse, LineResponse } from '$lib/types/master';
	import { formatRoleLabel, ROLE_LABELS } from '$lib/utils/constants';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', role: 'all', verified: 'all', page: 1, pageSize: 10 };
	const usersResource = new Resource<
		{ users: UserResponse[]; departments: DepartmentResponse[]; lines: LineResponse[] },
		void
	>(async (_, signal) => {
		const [users, departments, lines] = await Promise.all([
			authApi.getAllUsers({}, signal),
			masterApi.getAllDepartments(signal),
			masterApi.getAllLines(undefined, signal)
		]);
		return { users, departments, lines };
	});

	let showAddModal = $state(false);
	let creating = $state(false);
	let editingUser = $state<UserResponse | null>(null);
	let updating = $state(false);

	let users = $derived(usersResource.data?.users ?? []);
	let departments = $derived(usersResource.data?.departments ?? []);
	let lines = $derived(usersResource.data?.lines ?? []);
	let loading = $derived(usersResource.loading && usersResource.data === null);

	let urlSearch = $derived(readQueryString(page.url.searchParams, 'search', ''));
	let roleFilter = $derived(readQueryString(page.url.searchParams, 'role', 'all'));
	let verifiedFilter = $derived(readQueryString(page.url.searchParams, 'verified', 'all'));
	let currentPage = $derived(readQueryInt(page.url.searchParams, 'page', 1));
	let pageSize = $derived(readQueryInt(page.url.searchParams, 'pageSize', 10));

	let searchInput = $state('');
	$effect(() => {
		searchInput = urlSearch;
	});

	const debouncedSearch = createDebouncedCallback(() => {
		void updateQueryParams(page.url, { search: searchInput, page: 1 }, QUERY_DEFAULTS);
	}, 300);

	let filteredUsers = $derived(
		users.filter((u) => {
			const haystack = `${u.name} ${u.userName || ''} ${u.phone || ''} ${u.departmentName || ''} ${u.lineName || ''}`
				.toLowerCase();
			const matchesSearch = haystack.includes(searchInput.toLowerCase());
			const matchesRole = roleFilter === 'all' || u.role === roleFilter;
			const matchesVerified =
				verifiedFilter === 'all' ||
				(verifiedFilter === 'verified' && u.isVerified) ||
				(verifiedFilter === 'unverified' && !u.isVerified);
			return matchesSearch && matchesRole && matchesVerified;
		})
	);

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(filteredUsers.length / pageSize)))
	);
	let paginatedUsers = $derived(
		filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void usersResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => usersResource.load(undefined, { silent }),
			{ isPaused: () => creating || updating || showAddModal || editingUser !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			usersResource.abort();
		};
	});

	$effect(() => {
		const err = usersResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Data', text: err }));
		}
	});

	async function handleDeleteUser(user: UserResponse) {
		if (user.id === auth.user?.id) {
			void Swal.fire({
				icon: 'warning',
				title: 'Tidak Diizinkan',
				text: 'Anda tidak dapat menghapus akun Anda sendiri.'
			});
			return;
		}
		const result = await Swal.fire({
			icon: 'warning',
			title: 'Hapus User?',
			text: `Pengguna "${user.name}" (${formatRoleLabel(user.role)}) akan dihapus permanen.`,
			showCancelButton: true,
			confirmButtonText: 'Ya, Hapus',
			cancelButtonText: 'Batal',
			confirmButtonColor: '#dc3545'
		});
		if (!result.isConfirmed) return;
		try {
			if (user.role === 'Technician') {
				await authApi.deleteTechnician(user.id);
			} else {
				await authApi.deleteUser(user.id);
				await syncBadges(auth.user?.role);
			}
			await usersResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'User Terhapus!',
				text: `Pengguna "${user.name}" berhasil dihapus.`
			});
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menghapus User',
				text: (err as Error).message
			});
		}
	}
</script>

<PageHeader title="Manajemen User">
	<button type="button" class="btn btn-primary" onclick={() => (showAddModal = true)}>
		<i class="fas fa-plus"></i>Tambah User
	</button>
</PageHeader>

<div class="card overflow-hidden">
	<div class="card-header app-card-header">
		<h2 class="app-card-title">Daftar Pengguna</h2>
		<div class="d-flex flex-wrap gap-2">
			<select
				class="form-select form-select-sm"
				style="width: auto;"
				value={roleFilter}
				onchange={(e) =>
					updateQueryParams(page.url, { role: e.currentTarget.value, page: 1 }, QUERY_DEFAULTS)}
				aria-label="Filter role pengguna"
			>
				<option value="all">Semua role</option>
				{#each Object.keys(ROLE_LABELS) as r (r)}
					<option value={r}>{formatRoleLabel(r)}</option>
				{/each}
			</select>

			<select
				class="form-select form-select-sm"
				style="width: auto;"
				value={verifiedFilter}
				onchange={(e) =>
					updateQueryParams(
						page.url,
						{ verified: e.currentTarget.value, page: 1 },
						QUERY_DEFAULTS
					)}
				aria-label="Filter status verifikasi"
			>
				<option value="all">Semua status</option>
				<option value="verified">Terverifikasi</option>
				<option value="unverified">Belum Verifikasi</option>
			</select>

			<div class="app-search" style="width: 14rem;">
				<i class="fas fa-search"></i>
				<input
					type="text"
					class="form-control form-control-sm"
					placeholder="Cari nama, username..."
					aria-label="Cari pengguna"
					bind:value={searchInput}
					oninput={() => debouncedSearch.trigger()}
				/>
			</div>
		</div>
	</div>

	<div class="table-responsive">
		<table class="table table-hover app-table">
			<thead>
				<tr>
					<th>Pengguna</th>
					<th>Username</th>
					<th>Role</th>
					<th>Unit Kerja</th>
					<th>Status</th>
					<th class="text-end">Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#if loading}
					<tr>
						<td colspan="6" class="app-empty">
							<span
								class="spinner-border spinner-border-sm text-primary me-2"
								role="status"
							></span>
							Memuat data...
						</td>
					</tr>
				{:else if paginatedUsers.length === 0}
					<tr><td colspan="6" class="app-empty">Tidak ada data pengguna yang sesuai.</td></tr>
				{:else}
					{#each paginatedUsers as user (user.id)}
						<tr>
							<td>
								<div class="fw-medium">{user.name}</div>
								{#if user.phone}
									<div class="cell-sub tnum">{user.phone}</div>
								{/if}
							</td>
							<td class="text-body-secondary">{user.userName || '-'}</td>
							<td><span class="app-tag app-tag-primary">{formatRoleLabel(user.role)}</span></td>
							<td class="text-body-secondary">
								{#if user.role === 'Technician'}
									<span>{user.departmentName || '-'}</span>
								{:else if user.departmentName}
									<div>{user.departmentName}</div>
									{#if user.lineName}
										<div class="cell-sub">{user.lineName}</div>
									{/if}
								{:else}
									<span>-</span>
								{/if}
							</td>
							<td>
								{#if user.isVerified}
									<span
										class="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle"
									>
										Aktif
									</span>
								{:else}
									<span
										class="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle"
									>
										Menunggu ACC
									</span>
								{/if}
							</td>
							<td class="col-actions">
								<div class="app-row-actions">
									<button
										type="button"
										class="btn btn-sm btn-outline-secondary"
										onclick={() => (editingUser = user)}
										title="Edit pengguna"
									>
										<i class="fas fa-pen"></i>Edit
									</button>
									<button
										type="button"
										class="btn btn-sm btn-outline-danger"
										disabled={user.id === auth.user?.id}
										onclick={() => handleDeleteUser(user)}
										title="Hapus pengguna"
									>
										<i class="fas fa-trash"></i>Hapus
									</button>
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<Pagination
		totalItems={filteredUsers.length}
		currentPage={safePage}
		{pageSize}
		itemLabel="pengguna"
		onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
		onPageSizeChange={(s) =>
			updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
	/>
</div>

{#if showAddModal}
	<AddUserModal
		{departments}
		{lines}
		bind:creating
		oncreated={async (createdName) => {
			showAddModal = false;
			await usersResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'User Ditambahkan!',
				text: `Data ${createdName} berhasil disimpan.`
			});
		}}
		onclose={() => {
			if (!creating) showAddModal = false;
		}}
	/>
{/if}

{#if editingUser}
	<EditUserModal
		user={editingUser}
		{departments}
		{lines}
		bind:updating
		onupdated={async () => {
			editingUser = null;
			await usersResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'User Diperbarui!',
				text: 'Perubahan data pengguna berhasil disimpan.'
			});
		}}
		onclose={() => {
			if (!updating) editingUser = null;
		}}
	/>
{/if}