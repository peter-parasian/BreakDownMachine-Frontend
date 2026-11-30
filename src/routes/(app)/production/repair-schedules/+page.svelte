<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { operationsApi } from '$lib/api/operationsApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import RejectReasonModal from '$lib/components/ui/RejectReasonModal.svelte';
	import ScheduleRepairModal from '$lib/features/production/ScheduleRepairModal.svelte';
	import { notificationState } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { DamageReportResponse, RepairScheduleResponse } from '$lib/types/operations';
	import { formatServerDate, formatServerTime } from '$lib/utils/date';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', page: 1, pageSize: 5 };
	const scheduleResource = new Resource<
		{ reports: DamageReportResponse[]; schedules: RepairScheduleResponse[] },
		void
	>(async (_, signal) => {
		const [reports, schedules] = await Promise.all([
			operationsApi.getAllDamageReports({}, signal),
			operationsApi.getAllRepairSchedules({}, signal)
		]);
		return { reports, schedules };
	});

	let submitting = $state(false);
	let scheduleModalItem = $state<DamageReportResponse | null>(null);
	let rejectModalItem = $state<DamageReportResponse | null>(null);

	let reports = $derived(scheduleResource.data?.reports ?? []);
	let schedules = $derived(scheduleResource.data?.schedules ?? []);
	let loading = $derived(scheduleResource.loading && scheduleResource.data === null);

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

	let activeScheduleReportIds = $derived(
		new Set(
			schedules
				.filter((s) => s.approvalStatus === null || s.approvalStatus === true)
				.map((s) => s.reportId)
		)
	);

	let pendingReports = $derived(
		reports
			.filter((r) => {
				if (r.machineStatus !== 'Rusak') return false;
				if (r.status === null) return true;
				return r.status === true && !activeScheduleReportIds.has(r.reportId);
			})
			.filter((item) =>
				`${item.machineName} ${item.lineName} ${item.reportedByName} ${item.description}`
					.toLowerCase()
					.includes(searchInput.toLowerCase())
			)
	);

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(pendingReports.length / pageSize)))
	);
	let paginatedReports = $derived(
		pendingReports.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void scheduleResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => scheduleResource.load(undefined, { silent }),
			{ isPaused: () => submitting || scheduleModalItem !== null || rejectModalItem !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			scheduleResource.abort();
		};
	});

	let seenNotifTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenNotifTick) return;
		seenNotifTick = tick;
		if (!submitting && scheduleModalItem === null && rejectModalItem === null) {
			untrack(() => void scheduleResource.load(undefined, { silent: true }));
		}
	});

	$effect(() => {
		const err = scheduleResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Laporan', text: err }));
		}
	});

	async function submitSchedule(scheduleDate: string, scheduleDesc: string) {
		if (!scheduleModalItem) return;
		submitting = true;
		try {
			await operationsApi.createRepairSchedule(
				scheduleModalItem.reportId,
				scheduleDate,
				scheduleDesc
			);
			scheduleModalItem = null;
			await scheduleResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Jadwal Disimpan!',
				text: 'Jadwal perbaikan telah diteruskan ke Leader Maintenance.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal', text: (err as Error).message });
		} finally {
			submitting = false;
		}
	}

	async function submitReject(reason: string) {
		if (!rejectModalItem) return;
		submitting = true;
		try {
			await operationsApi.rejectDamageReport(rejectModalItem.reportId, reason);
			rejectModalItem = null;
			await scheduleResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'info',
				title: 'Laporan Ditolak',
				text: 'Alasan penolakan telah dikirim ke Leader Production.'
			});
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menolak Laporan',
				text: (err as Error).message
			});
		} finally {
			submitting = false;
		}
	}
</script>

<PageHeader title="Mesin Rusak" />

<div class="card overflow-hidden">
	<div class="card-header app-card-header">
		<h2 class="app-card-title">Menunggu Penjadwalan</h2>
		<div class="app-search">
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

	<div class="table-responsive">
		<table class="table table-hover app-table">
			<thead>
				<tr>
					<th>Mesin</th>
					<th class="cell-wide">Kerusakan</th>
					<th>Pelapor</th>
					<th class="col-date">Tanggal</th>
					<th class="text-end">Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#if loading}
					<tr>
						<td colspan="5" class="app-empty">
							<span
								class="spinner-border spinner-border-sm text-primary me-2"
								role="status"
							></span>
							Memuat data...
						</td>
					</tr>
				{:else if paginatedReports.length === 0}
					<tr><td colspan="5" class="app-empty">Tidak ada laporan yang menunggu penjadwalan.</td></tr>
				{:else}
					{#each paginatedReports as item (item.reportId)}
						<tr>
							<td>
								<div class="fw-medium">{item.machineName}</div>
								<div class="cell-sub">{item.lineName}</div>
								{#if item.status === true}
									<span
										class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle mt-1"
									>
										Jadwal ditolak · jadwalkan ulang
									</span>
								{/if}
							</td>
							<td class="cell-wide text-body-secondary">{item.description}</td>
							<td>{item.reportedByName}</td>
							<td class="col-date tnum">
								<div>{formatServerDate(item.reportedAt)}</div>
								<div class="cell-sub">{formatServerTime(item.reportedAt)}</div>
							</td>
							<td class="col-actions">
								<div class="app-row-actions">
									<button
										type="button"
										class="btn btn-sm btn-primary"
										onclick={() => (scheduleModalItem = item)}
									>
										<i class="fas fa-calendar-plus"></i>Jadwalkan
									</button>
									<button
										type="button"
										class="btn btn-sm btn-outline-danger"
										onclick={() => (rejectModalItem = item)}
									>
										<i class="fas fa-times"></i>Tolak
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
		totalItems={pendingReports.length}
		currentPage={safePage}
		{pageSize}
		itemLabel="laporan"
		onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
		onPageSizeChange={(s) =>
			updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
	/>
</div>

{#if scheduleModalItem}
	<ScheduleRepairModal
		report={scheduleModalItem}
		{submitting}
		onsubmit={submitSchedule}
		onclose={() => {
			if (!submitting) scheduleModalItem = null;
		}}
	/>
{/if}

{#if rejectModalItem}
	<RejectReasonModal
		title="Tolak Laporan: {rejectModalItem.machineName}"
		subtitle="Dilaporkan oleh {rejectModalItem.reportedByName}"
		inputId="rejReason"
		placeholder="Alasan laporan ditolak (minimal 3 karakter)..."
		submitLabel="Tolak Laporan"
		{submitting}
		onsubmit={submitReject}
		onclose={() => {
			if (!submitting) rejectModalItem = null;
		}}
	/>
{/if}