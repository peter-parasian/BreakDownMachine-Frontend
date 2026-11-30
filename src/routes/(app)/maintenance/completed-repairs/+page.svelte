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
	import type { DamageReportResponse, RepairLogResponse } from '$lib/types/operations';
	import { formatServerDateTime } from '$lib/utils/date';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', page: 1, pageSize: 5 };
	const repairLogResource = new Resource<
		{ logs: RepairLogResponse[]; reports: DamageReportResponse[] },
		void
	>(async (_, signal) => {
		const [logs, reports] = await Promise.all([
			operationsApi.getAllRepairLogs({ isCompleted: false }, signal),
			operationsApi.getAllDamageReports({}, signal)
		]);
		return { logs, reports };
	});

	let completingId = $state<number | null>(null);

	let logs = $derived(repairLogResource.data?.logs ?? []);
	let reports = $derived(repairLogResource.data?.reports ?? []);
	let loading = $derived(repairLogResource.loading && repairLogResource.data === null);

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

	let reportMap = $derived(new Map(reports.map((r) => [r.reportId, r])));

	let inProgressLogs = $derived(
		logs
			.filter((l) => l.repairCompletionTime === null)
			.map((l) => ({
				...l,
				reporterName: reportMap.get(l.reportId)?.reportedByName || '-'
			}))
			.filter((item) =>
				`${item.machineName} ${item.lineName} ${item.reporterName}`
					.toLowerCase()
					.includes(searchInput.toLowerCase())
			)
	);

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(inProgressLogs.length / pageSize)))
	);
	let paginatedLogs = $derived(
		inProgressLogs.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void repairLogResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => repairLogResource.load(undefined, { silent }),
			{ isPaused: () => completingId !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			repairLogResource.abort();
		};
	});

	let seenNotifTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenNotifTick) return;
		seenNotifTick = tick;
		if (completingId === null) {
			untrack(() => void repairLogResource.load(undefined, { silent: true }));
		}
	});

	$effect(() => {
		const err = repairLogResource.error;
		if (err) {
			untrack(() =>
				void Swal.fire({ icon: 'error', title: 'Gagal Memuat Log Perbaikan', text: err })
			);
		}
	});

	async function handleComplete(item: RepairLogResponse) {
		completingId = item.logId;
		try {
			await operationsApi.completeRepairLog(item.logId);
			await refreshUnreadCount();
			await repairLogResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Perbaikan Selesai!',
				text: `Mesin ${item.machineName} kembali berstatus Operasional.`
			});
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menyelesaikan Perbaikan',
				text: (err as Error).message
			});
		} finally {
			completingId = null;
		}
	}
</script>

<PageHeader title="Perbaikan Selesai" />

<div class="card overflow-hidden">
	<div class="card-header app-card-header">
		<h2 class="app-card-title">Menunggu Penyelesaian</h2>
		<div class="app-search">
			<i class="fas fa-search"></i>
			<input
				type="text"
				class="form-control form-control-sm"
				placeholder="Cari mesin atau pelapor..."
				aria-label="Cari mesin atau pelapor"
				bind:value={searchInput}
				oninput={() => debouncedSearch.trigger()}
			/>
		</div>
	</div>

	<div class="table-responsive">
		<table class="table table-hover app-table">
			<thead>
				<tr>
					<th>Mesin</th>
					<th>Pelapor</th>
					<th>Persetujuan KYT</th>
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
				{:else if paginatedLogs.length === 0}
					<tr>
						<td colspan="4" class="app-empty">Tidak ada perbaikan yang menunggu penyelesaian.</td>
					</tr>
				{:else}
					{#each paginatedLogs as item (item.logId)}
						<tr>
							<td>
								<div class="fw-medium">{item.machineName}</div>
								<div class="cell-sub">{item.lineName}</div>
							</td>
							<td>{item.reporterName}</td>
							<td class="tnum text-nowrap">
								{#if item.kytApprovalTime}
									{formatServerDateTime(item.kytApprovalTime)} WIB
								{:else}
									<span
										class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle"
									>
										Belum Disetujui
									</span>
								{/if}
							</td>
							<td class="col-actions">
								<button
									type="button"
									class="btn btn-sm btn-primary"
									disabled={completingId === item.logId}
									onclick={() => handleComplete(item)}
								>
									{completingId === item.logId ? 'Memproses...' : 'Selesai'}
								</button>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<Pagination
		totalItems={inProgressLogs.length}
		currentPage={safePage}
		{pageSize}
		itemLabel="perbaikan"
		onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
		onPageSizeChange={(s) =>
			updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
	/>
</div>