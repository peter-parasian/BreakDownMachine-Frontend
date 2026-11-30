<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { masterApi } from '$lib/api/masterApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import EditMachineModal from '$lib/features/admin/EditMachineModal.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { LineResponse, MachineAssignment, MachineResponse } from '$lib/types/master';
	import { getMachineStatusBadgeClass, MACHINE_STATUSES } from '$lib/utils/constants';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', status: 'all', page: 1, pageSize: 5 };
	const machineResource = new Resource<
		{ lines: LineResponse[]; machines: MachineResponse[] },
		void
	>(async (_, signal) => {
		const [lines, machines] = await Promise.all([
			masterApi.getAllLines(undefined, signal),
			masterApi.getAllMachines({}, signal)
		]);
		return { lines, machines };
	});

	let name = $state('');
	let lineId = $state('');
	let saving = $state(false);
	let editingMachine = $state<MachineResponse | null>(null);
	let updating = $state(false);

	let lines = $derived(machineResource.data?.lines ?? []);
	let machines = $derived(machineResource.data?.machines ?? []);
	let loading = $derived(machineResource.loading && machineResource.data === null);

	let urlSearch = $derived(readQueryString(page.url.searchParams, 'search', ''));
	let statusFilter = $derived(readQueryString(page.url.searchParams, 'status', 'all'));
	let currentPage = $derived(readQueryInt(page.url.searchParams, 'page', 1));
	let pageSize = $derived(readQueryInt(page.url.searchParams, 'pageSize', 5));

	let searchInput = $state('');
	$effect(() => {
		searchInput = urlSearch;
	});

	const debouncedSearch = createDebouncedCallback(() => {
		void updateQueryParams(page.url, { search: searchInput, page: 1 }, QUERY_DEFAULTS);
	}, 300);

	let filteredMachines = $derived(
		machines
			.map((m) => ({
				...m,
				lineNames: (m.assignments || []).map((a) => a.lineName).join(', ') || '-'
			}))
			.filter((m) => {
				const matchesSearch = `${m.name} ${m.lineNames}`
					.toLowerCase()
					.includes(searchInput.toLowerCase());
				const matchesStatus =
					statusFilter === 'all' ||
					(m.status || '').toLowerCase() === statusFilter.toLowerCase();
				return matchesSearch && matchesStatus;
			})
	);

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(filteredMachines.length / pageSize)))
	);
	let paginatedMachines = $derived(
		filteredMachines.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void machineResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => machineResource.load(undefined, { silent }),
			{ isPaused: () => saving || updating || editingMachine !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			machineResource.abort();
		};
	});

	$effect(() => {
		const err = machineResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Data', text: err }));
		}
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		const selectedLine = lines.find((l) => l.id === Number(lineId));
		if (!selectedLine) return;
		saving = true;
		try {
			await masterApi.createMachine(
				name.trim(),
				[{ departmentId: selectedLine.departmentId, lineId: selectedLine.id }],
				'Operasional'
			);
			name = '';
			lineId = '';
			await machineResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Berhasil!',
				text: 'Mesin baru berhasil ditambahkan.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal', text: (err as Error).message });
		} finally {
			saving = false;
		}
	}

	async function handleUpdate(payload: {
		name: string;
		status: string;
		assignments: MachineAssignment[];
	}) {
		if (!editingMachine) return;
		updating = true;
		try {
			await masterApi.updateMachine(editingMachine.id, payload);
			editingMachine = null;
			await machineResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Diperbarui!',
				text: 'Data mesin berhasil diperbarui.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal Memperbarui', text: (err as Error).message });
		} finally {
			updating = false;
		}
	}

	async function handleDelete(m: MachineResponse) {
		const result = await Swal.fire({
			icon: 'warning',
			title: 'Hapus Mesin?',
			text: `Mesin "${m.name}" akan dihapus permanen.`,
			showCancelButton: true,
			confirmButtonText: 'Ya, Hapus',
			cancelButtonText: 'Batal',
			confirmButtonColor: '#dc3545'
		});
		if (!result.isConfirmed) return;
		try {
			await masterApi.deleteMachine(m.id);
			await machineResource.load(undefined, { silent: true });
			void Swal.fire({ icon: 'success', title: 'Terhapus!', text: 'Mesin berhasil dihapus.' });
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: (err as Error).message });
		}
	}
</script>

<PageHeader title="Mesin" />

<div class="row g-3">
	<div class="col-lg-4">
		<div class="card">
			<div class="card-header app-card-header"><h2 class="app-card-title">Tambah Baru</h2></div>
			<div class="card-body">
				<form onsubmit={handleSubmit}>
					<div class="mb-3">
						<label for="mName" class="form-label">Nama Mesin</label>
						<input
							id="mName"
							type="text"
							class="form-control"
							minlength="2"
							maxlength="100"
							placeholder="Contoh: Laser Marking Machine"
							bind:value={name}
							required
						/>
					</div>
					<div class="mb-3">
						<label for="mLine" class="form-label">Lini Produksi</label>
						<select id="mLine" class="form-select" bind:value={lineId} required>
							<option value="">Pilih lini produksi</option>
							{#each lines as pl (pl.id)}
								<option value={String(pl.id)}>{pl.name} - {pl.departmentName}</option>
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
				<div class="d-flex flex-wrap gap-2">
					<select
						class="form-select form-select-sm"
						style="width: auto;"
						value={statusFilter}
						onchange={(e) =>
							updateQueryParams(
								page.url,
								{ status: e.currentTarget.value, page: 1 },
								QUERY_DEFAULTS
							)}
						aria-label="Filter status mesin"
					>
						<option value="all">Semua status</option>
						{#each MACHINE_STATUSES as st (st)}
							<option value={st}>{st}</option>
						{/each}
					</select>
					<div class="app-search" style="width: 12rem;">
						<i class="fas fa-search"></i>
						<input
							type="text"
							class="form-control form-control-sm"
							placeholder="Cari mesin..."
							aria-label="Cari mesin"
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
							<th>Nama Mesin</th>
							<th>Lini Produksi</th>
							<th>Status</th>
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
						{:else if paginatedMachines.length === 0}
							<tr><td colspan="4" class="app-empty">Tidak ada mesin yang sesuai.</td></tr>
						{:else}
							{#each paginatedMachines as m (m.id)}
								<tr>
									<td class="fw-medium">{m.name}</td>
									<td class="text-body-secondary">{m.lineNames}</td>
									<td>
										<span
											class={[
												'badge rounded-pill text-capitalize',
												getMachineStatusBadgeClass(m.status)
											]}
										>
											{m.status}
										</span>
									</td>
									<td class="col-actions">
										<div class="app-row-actions">
											<button
												type="button"
												class="btn btn-sm btn-outline-secondary"
												onclick={() => (editingMachine = m)}
												title="Edit mesin"
											>
												<i class="fas fa-pen"></i>Edit
											</button>
											<button
												type="button"
												class="btn btn-sm btn-outline-danger"
												onclick={() => handleDelete(m)}
												title="Hapus mesin"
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
				totalItems={filteredMachines.length}
				currentPage={safePage}
				{pageSize}
				itemLabel="mesin"
				onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
				onPageSizeChange={(s) =>
					updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
			/>
		</div>
	</div>
</div>

{#if editingMachine}
	<EditMachineModal
		machine={editingMachine}
		{lines}
		{updating}
		onsubmit={handleUpdate}
		onclose={() => {
			if (!updating) editingMachine = null;
		}}
	/>
{/if}