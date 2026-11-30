<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { masterApi } from '$lib/api/masterApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import BusinessUnitFormModal from '$lib/features/admin/BusinessUnitFormModal.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { DepartmentResponse } from '$lib/types/master';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', page: 1, pageSize: 5 };
	const deptResource = new Resource<DepartmentResponse[], void>((_, signal) =>
		masterApi.getAllDepartments(signal)
	);

	let name = $state('');
	let saving = $state(false);
	let editingUnit = $state<DepartmentResponse | null>(null);
	let updating = $state(false);

	let departments = $derived(deptResource.data ?? []);
	let loading = $derived(deptResource.loading && deptResource.data === null);
	let urlSearch = $derived(readQueryString(page.url.searchParams, 'search', ''));
	let currentPage = $derived(readQueryInt(page.url.searchParams, 'page', 1));
	let pageSize = $derived(readQueryInt(page.url.searchParams, 'pageSize', 5));

	let searchInput = $state('');
	$effect(() => {
		searchInput = urlSearch;
	});

	const debouncedSearch = createDebouncedCallback(() => {
		void updateQueryParams(page.url, { search: searchInput, page: 1 }, QUERY_DEFAULTS);
	}, 300);

	let filteredUnits = $derived(
		departments.filter((bu) => bu.name.toLowerCase().includes(searchInput.toLowerCase()))
	);
	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(filteredUnits.length / pageSize)))
	);
	let paginatedUnits = $derived(
		filteredUnits.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void deptResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => deptResource.load(undefined, { silent }),
			{ isPaused: () => saving || updating || editingUnit !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			deptResource.abort();
		};
	});

	$effect(() => {
		const err = deptResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Data', text: err }));
		}
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!name.trim()) return;
		saving = true;
		try {
			await masterApi.createDepartment(name.trim());
			name = '';
			await deptResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Berhasil!',
				text: 'Unit Bisnis berhasil ditambahkan.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal', text: (err as Error).message });
		} finally {
			saving = false;
		}
	}

	async function handleUpdate(nextName: string) {
		if (!editingUnit) return;
		updating = true;
		try {
			await masterApi.updateDepartment(editingUnit.id, nextName);
			editingUnit = null;
			await deptResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Diperbarui!',
				text: 'Unit Bisnis berhasil diperbarui.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal Memperbarui', text: (err as Error).message });
		} finally {
			updating = false;
		}
	}

	async function handleDelete(bu: DepartmentResponse) {
		const result = await Swal.fire({
			icon: 'warning',
			title: 'Hapus Unit Bisnis?',
			text: `Unit bisnis "${bu.name}" akan dihapus permanen.`,
			showCancelButton: true,
			confirmButtonText: 'Ya, Hapus',
			cancelButtonText: 'Batal',
			confirmButtonColor: '#dc3545'
		});
		if (!result.isConfirmed) return;
		try {
			await masterApi.deleteDepartment(bu.id);
			await deptResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Terhapus!',
				text: 'Unit Bisnis berhasil dihapus.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: (err as Error).message });
		}
	}
</script>

<PageHeader title="Unit Bisnis" />

<div class="row g-3">
	<div class="col-lg-4">
		<div class="card">
			<div class="card-header app-card-header"><h2 class="app-card-title">Tambah Baru</h2></div>
			<div class="card-body">
				<form onsubmit={handleSubmit}>
					<div class="mb-3">
						<label for="buName" class="form-label">Nama Unit Bisnis</label>
						<input
							id="buName"
							type="text"
							class="form-control"
							minlength="2"
							maxlength="100"
							placeholder="Contoh: Departemen Elektronik"
							bind:value={name}
							required
						/>
					</div>
					<div class="d-flex justify-content-end">
						<button type="submit" class="btn btn-primary" disabled={saving}>
							<i class="fas fa-plus"></i>{saving ? 'Menyimpan...' : 'Tambah'}
						</button>
					</div>
				</form>
			</div>
		</div>
	</div>

	<div class="col-lg-8">
		<div class="card overflow-hidden">
			<div class="card-header app-card-header">
				<h2 class="app-card-title">Daftar</h2>
				<div class="app-search">
					<i class="fas fa-search"></i>
					<input
						type="text"
						class="form-control form-control-sm"
						placeholder="Cari unit bisnis..."
						aria-label="Cari unit bisnis"
						bind:value={searchInput}
						oninput={() => debouncedSearch.trigger()}
					/>
				</div>
			</div>

			<div class="table-responsive">
				<table class="table table-hover app-table">
					<thead>
						<tr>
							<th>Nama Unit Bisnis</th>
							<th class="text-end">ID</th>
							<th class="text-end">Aksi</th>
						</tr>
					</thead>
					<tbody>
						{#if loading}
							<tr>
								<td colspan="3" class="app-empty">
									<span
										class="spinner-border spinner-border-sm text-primary me-2"
										role="status"
									></span>
									Memuat data...
								</td>
							</tr>
						{:else if paginatedUnits.length === 0}
							<tr><td colspan="3" class="app-empty">Tidak ada unit bisnis.</td></tr>
						{:else}
							{#each paginatedUnits as bu (bu.id)}
								<tr>
									<td class="fw-medium">{bu.name}</td>
									<td class="text-end text-body-secondary tnum">#{bu.id}</td>
									<td class="col-actions">
										<div class="app-row-actions">
											<button
												type="button"
												class="btn btn-sm btn-outline-secondary"
												onclick={() => (editingUnit = bu)}
												title="Edit unit bisnis"
											>
												<i class="fas fa-pen"></i>Edit
											</button>
											<button
												type="button"
												class="btn btn-sm btn-outline-danger"
												onclick={() => handleDelete(bu)}
												title="Hapus unit bisnis"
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
				totalItems={filteredUnits.length}
				currentPage={safePage}
				{pageSize}
				itemLabel="unit bisnis"
				onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
				onPageSizeChange={(s) =>
					updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
			/>
		</div>
	</div>
</div>

{#if editingUnit}
	<BusinessUnitFormModal
		unit={editingUnit}
		{updating}
		onsubmit={handleUpdate}
		onclose={() => {
			if (!updating) editingUnit = null;
		}}
	/>
{/if}