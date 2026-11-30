<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { operationsApi } from '$lib/api/operationsApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import RejectReasonModal from '$lib/components/ui/RejectReasonModal.svelte';
	import KytFormModal, {
		type ScheduleViewItem
	} from '$lib/features/maintenance/KytFormModal.svelte';
	import { notificationState } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { DamageReportResponse, RepairScheduleResponse } from '$lib/types/operations';
	import { formatServerDate } from '$lib/utils/date';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', page: 1, pageSize: 5 };
	const approvalResource = new Resource<
		{ schedules: RepairScheduleResponse[]; reports: DamageReportResponse[] },
		void
	>(async (_, signal) => {
		const [schedules, reports] = await Promise.all([
			operationsApi.getAllRepairSchedules({}, signal),
			operationsApi.getAllDamageReports({}, signal)
		]);
		return { schedules, reports };
	});

	let submitting = $state(false);
	let activeKytItem = $state<ScheduleViewItem | null>(null);
	let activeRejectItem = $state<ScheduleViewItem | null>(null);

	let schedules = $derived(approvalResource.data?.schedules ?? []);
	let reports = $derived(approvalResource.data?.reports ?? []);
	let loading = $derived(approvalResource.loading && approvalResource.data === null);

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

	let pendingSchedules = $derived(
		schedules
			.filter((s) => {
				if (s.hasKytReport) return false;
				const isInitialPending = s.approvalStatus === null && s.machineStatus === 'Pending';
				const isRejectedKytResubmit =
					s.approvalStatus === true && s.machineStatus === 'Pemeriksaan';
				return isInitialPending || isRejectedKytResubmit;
			})
			.map((s): ScheduleViewItem => {
				const rep = reportMap.get(s.reportId);
				return {
					...s,
					damageDescription: rep?.description || '-',
					reporterName: rep?.reportedByName || s.createdByName || '-'
				};
			})
			.filter((item) =>
				`${item.machineName} ${item.lineName} ${item.reporterName} ${item.description}`
					.toLowerCase()
					.includes(searchInput.toLowerCase())
			)
	);

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(pendingSchedules.length / pageSize)))
	);
	let paginatedSchedules = $derived(
		pendingSchedules.slice((safePage - 1) * pageSize, safePage * pageSize)
	);

	onMount(() => {
		void approvalResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => approvalResource.load(undefined, { silent }),
			{ isPaused: () => submitting || activeKytItem !== null || activeRejectItem !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			approvalResource.abort();
		};
	});

	let seenNotifTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenNotifTick) return;
		seenNotifTick = tick;
		if (!submitting && activeKytItem === null && activeRejectItem === null) {
			untrack(() => void approvalResource.load(undefined, { silent: true }));
		}
	});

	$effect(() => {
		const err = approvalResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Jadwal', text: err }));
		}
	});

	async function submitReject(reason: string) {
		if (!activeRejectItem) return;
		submitting = true;
		try {
			await operationsApi.rejectRepairSchedule(activeRejectItem.scheduleId, reason);
			activeRejectItem = null;
			await approvalResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'info',
				title: 'Jadwal Ditolak',
				text: 'Alasan penolakan telah dikirim ke Manager Production.'
			});
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menolak Jadwal',
				text: (err as Error).message
			});
		} finally {
			submitting = false;
		}
	}
</script>

<PageHeader title="Jadwal Perbaikan" />

<div class="card overflow-hidden">
	<div class="card-header app-card-header">
		<h2 class="app-card-title">Menunggu Persetujuan</h2>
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
					<th class="col-date">Tgl. Jadwal</th>
					<th>Mesin</th>
					<th class="cell-wide">Kerusakan</th>
					<th>Pelapor</th>
					<th class="cell-wide">Rencana Perbaikan</th>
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
				{:else if paginatedSchedules.length === 0}
					<tr><td colspan="6" class="app-empty">Tidak ada jadwal yang menunggu persetujuan.</td></tr>
				{:else}
					{#each paginatedSchedules as item (item.scheduleId)}
						<tr>
							<td class="col-date tnum fw-medium">
								{item.scheduleDate
									? formatServerDate(item.scheduleDate, {
											day: '2-digit',
											month: 'short',
											year: 'numeric'
										})
									: '-'}
							</td>
							<td>
								<div class="fw-medium">{item.machineName}</div>
								<div class="cell-sub">{item.lineName}</div>
								{#if item.approvalStatus === true}
									<span
										class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle mt-1"
									>
										KYT ditolak · ajukan ulang atau tolak jadwal
									</span>
								{/if}
							</td>
							<td class="cell-wide text-body-secondary">{item.damageDescription}</td>
							<td>{item.reporterName}</td>
							<td class="cell-wide text-body-secondary">{item.description}</td>
							<td class="col-actions">
								<div class="app-row-actions">
									<button
										type="button"
										class="btn btn-sm btn-primary"
										onclick={() => (activeKytItem = item)}
									>
										<i class="fas fa-check-circle"></i>Setuju
									</button>
									<button
										type="button"
										class="btn btn-sm btn-outline-danger"
										onclick={() => (activeRejectItem = item)}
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
		totalItems={pendingSchedules.length}
		currentPage={safePage}
		{pageSize}
		itemLabel="jadwal"
		onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
		onPageSizeChange={(s) =>
			updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
	/>
</div>

{#if activeKytItem}
	<KytFormModal
		item={activeKytItem}
		bind:submitting
		onsubmitted={async () => {
			activeKytItem = null;
			await approvalResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'KYT Disimpan!',
				text: 'Dokumen KYT berhasil diajukan ke Manager Maintenance untuk disetujui.'
			});
		}}
		onclose={() => {
			if (!submitting) activeKytItem = null;
		}}
	/>
{/if}

{#if activeRejectItem}
	<RejectReasonModal
		title="Tolak Jadwal: {activeRejectItem.machineName}"
		subtitle="Dijadwalkan oleh {activeRejectItem.createdByName || activeRejectItem.reporterName}"
		inputId="rejSchedReason"
		placeholder="Alasan jadwal ditolak (minimal 3 karakter)..."
		submitLabel="Tolak Jadwal"
		{submitting}
		onsubmit={submitReject}
		onclose={() => {
			if (!submitting) activeRejectItem = null;
		}}
	/>
{/if}