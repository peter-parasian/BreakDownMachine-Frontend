<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { masterApi } from '$lib/api/masterApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import ProductionLineFormModal from '$lib/features/admin/ProductionLineFormModal.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { DepartmentResponse, LineResponse } from '$lib/types/master';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', page: 1, pageSize: 5 };
	const masterResource = new Resource<
		{ departments: DepartmentResponse[]; lines: LineResponse[] },
		void
	>(async (_, signal) => {
		const [departments, lines] = await Promise.all([
			masterApi.getAllDepartments(signal),
			masterApi.getAllLines(undefined, signal)
		]);
		return { departments, lines };
	});

	let name = $state('');
	let departmentId = $state('');
	let saving = $state(false);
	let editingLine = $state<LineResponse | null>(null);
	let updating = $state(false);

	let departments = $derived(masterResource.data?.departments ?? []);
	let lines = $derived(masterResource.data?.lines ?? []);
	let loading = $derived(masterResource.loading && masterResource.data === null);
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

	let filteredLines = $derived(
		lines.filter((item) =>
			`${item.name} ${item.departmentName}`.toLowerCase().includes(searchInput.toLowerCase())
		)
	);
	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(filteredLines.length / pageSize)))
	);
	let paginatedLines = $derived(
		filteredLines.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void masterResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => masterResource.load(undefined, { silent }),
			{ isPaused: () => saving || updating || editingLine !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			masterResource.abort();
		};
	});

	$effect(() => {
		const err = masterResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Data', text: err }));
		}
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		saving = true;
		try {
			await masterApi.createLine(name.trim(), departmentId);
			name = '';
			departmentId = '';
			await masterResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Berhasil!',
				text: 'Lini produksi berhasil ditambahkan.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal', text: (err as Error).message });
		} finally {
			saving = false;
		}
	}

	async function handleUpdate(nextName: string, nextDeptId: string) {
		if (!editingLine) return;
		updating = true;
		try {
			await masterApi.updateLine(editingLine.id, nextName, nextDeptId);
			editingLine = null;
			await masterResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Diperbarui!',
				text: 'Lini produksi berhasil diperbarui.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal Memperbarui', text: (err as Error).message });
		} finally {
			updating = false;
		}
	}

	async function handleDelete(pl: LineResponse) {
		const result = await Swal.fire({
			icon: 'warning',
			title: 'Hapus Lini Produksi?',
			text: `Lini "${pl.name}" (${pl.departmentName}) akan dihapus permanen.`,
			showCancelButton: true,
			confirmButtonText: 'Ya, Hapus',
			cancelButtonText: 'Batal',
			confirmButtonColor: '#dc3545'
		});
		if (!result.isConfirmed) return;
		try {
			await masterApi.deleteLine(pl.id);
			await masterResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Terhapus!',
				text: 'Lini produksi berhasil dihapus.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: (err as Error).message });
		}
	}
</script>

<PageHeader title="Lini Produksi" />

<div class="row g-3">
	<div class="col-lg-4">
		<div class="card">
			<div class="card-header app-card-header"><h2 class="app-card-title">Tambah Baru</h2></div>
			<div class="card-body">
				<form onsubmit={handleSubmit}>
					<div class="mb-3">
						<label for="plName" class="form-label">Nama Lini Produksi</label>
						<input
							id="plName"
							type="text"
							class="form-control"
							minlength="2"
							maxlength="100"
							placeholder="Contoh: Lini Pompa 3"
							bind:value={name}
							required
						/>
					</div>
					<div class="mb-3">
						<label for="plBu" class="form-label">Unit Bisnis</label>
						<select id="plBu" class="form-select" bind:value={departmentId} required>
							<option value="">Pilih unit bisnis</option>
							{#each departments as bu (bu.id)}
								<option value={String(bu.id)}>{bu.name}</option>
							{/each}
						</select>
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
						placeholder="Cari lini atau divisi..."
						aria-label="Cari lini produksi"
						bind:value={searchInput}
						oninput={() => debouncedSearch.trigger()}
					/>
				</div>
			</div>

			<div class="table-responsive">
				<table class="table table-hover app-table">
					<thead>
						<tr>
							<th>Lini Produksi</th>
							<th>Unit Bisnis</th>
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
						{:else if paginatedLines.length === 0}
							<tr><td colspan="3" class="app-empty">Tidak ada lini produksi.</td></tr>
						{:else}
							{#each paginatedLines as pl (pl.id)}
								<tr>
									<td class="fw-medium">{pl.name}</td>
									<td><span class="app-tag">{pl.departmentName}</span></td>
									<td class="col-actions">
										<div class="app-row-actions">
											<button
												type="button"
												class="btn btn-sm btn-outline-secondary"
												onclick={() => (editingLine = pl)}
												title="Edit lini produksi"
											>
												<i class="fas fa-pen"></i>Edit
											</button>
											<button
												type="button"
												class="btn btn-sm btn-outline-danger"
												onclick={() => handleDelete(pl)}
												title="Hapus lini produksi"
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
				totalItems={filteredLines.length}
				currentPage={safePage}
				{pageSize}
				itemLabel="lini produksi"
				onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
				onPageSizeChange={(s) =>
					updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
			/>
		</div>
	</div>
</div>

{#if editingLine}
	<ProductionLineFormModal
		line={editingLine}
		{departments}
		{updating}
		onsubmit={handleUpdate}
		onclose={() => {
			if (!updating) editingLine = null;
		}}
	/>
{/if}