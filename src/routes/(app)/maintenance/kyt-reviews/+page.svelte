<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { operationsApi } from '$lib/api/operationsApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import RejectReasonModal from '$lib/components/ui/RejectReasonModal.svelte';
	import ReviewKytModal, {
		type KytReviewViewItem
	} from '$lib/features/maintenance/ReviewKytModal.svelte';
	import { notificationState } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { DamageReportResponse, KytReportResponse } from '$lib/types/operations';
	import { formatServerDateTime } from '$lib/utils/date';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	const QUERY_DEFAULTS = { search: '', page: 1, pageSize: 5 };
	const kytResource = new Resource<
		{ kyts: KytReportResponse[]; reports: DamageReportResponse[] },
		void
	>(async (_, signal) => {
		const [kyts, reports] = await Promise.all([
			operationsApi.getAllKytReports({}, signal),
			operationsApi.getAllDamageReports({}, signal)
		]);
		return { kyts, reports };
	});

	let submitting = $state(false);
	let reviewingKyt = $state<KytReviewViewItem | null>(null);
	let rejectingKyt = $state<KytReviewViewItem | null>(null);

	let kytList = $derived(kytResource.data?.kyts ?? []);
	let reports = $derived(kytResource.data?.reports ?? []);
	let loading = $derived(kytResource.loading && kytResource.data === null);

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

	let pendingKyts = $derived(
		kytList
			.filter((k) => k.approvalStatus === null)
			.map((k): KytReviewViewItem => {
				const rep = reportMap.get(k.reportId);
				const technicianNames = Array.isArray(k.technicians)
					? k.technicians.map((t) => (typeof t === 'string' ? t : t.name)).filter(Boolean)
					: String(k.technicians || '')
							.split(',')
							.map((t) => t.trim())
							.filter(Boolean);
				return {
					...k,
					lineName: rep?.lineName || '-',
					damageDescription: rep?.description || k.description || '-',
					reporterName: rep?.reportedByName || '-',
					technicianNames
				};
			})
			.filter((item) =>
				`${item.createdByName} ${item.machineName} ${item.reporterName}`
					.toLowerCase()
					.includes(searchInput.toLowerCase())
			)
	);

	let safePage = $derived(
		Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(pendingKyts.length / pageSize)))
	);
	let paginatedKyts = $derived(pendingKyts.slice((safePage - 1) * pageSize, safePage * pageSize));

	onMount(() => {
		void kytResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => kytResource.load(undefined, { silent }),
			{ isPaused: () => submitting || reviewingKyt !== null || rejectingKyt !== null }
		);
		return () => {
			unsub();
			debouncedSearch.cancel();
			kytResource.abort();
		};
	});

	let seenNotifTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenNotifTick) return;
		seenNotifTick = tick;
		if (!submitting && reviewingKyt === null && rejectingKyt === null) {
			untrack(() => void kytResource.load(undefined, { silent: true }));
		}
	});

	$effect(() => {
		const err = kytResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat KYT', text: err }));
		}
	});

	async function handleApproveKyt(kytId: number) {
		submitting = true;
		try {
			await operationsApi.approveKytReport(kytId);
			reviewingKyt = null;
			await kytResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'KYT Disetujui!',
				text: 'Status mesin berubah menjadi Perbaikan dan masuk daftar Penyelesaian Perbaikan.'
			});
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menyetujui KYT',
				text: (err as Error).message
			});
		} finally {
			submitting = false;
		}
	}

	async function handleRejectKyt(reason: string) {
		if (!rejectingKyt) return;
		submitting = true;
		try {
			await operationsApi.rejectKytReport(rejectingKyt.kytId, reason);
			rejectingKyt = null;
			await kytResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'info',
				title: 'KYT Ditolak',
				text: 'Alasan penolakan telah dikirim ke Leader Maintenance.'
			});
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menolak KYT',
				text: (err as Error).message
			});
		} finally {
			submitting = false;
		}
	}
</script>

<PageHeader title="Persetujuan KYT" />

<div class="card overflow-hidden">
	<div class="card-header app-card-header">
		<h2 class="app-card-title">Menunggu Persetujuan</h2>
		<div class="app-search">
			<i class="fas fa-search"></i>
			<input
				type="text"
				class="form-control form-control-sm"
				placeholder="Cari pembuat atau mesin..."
				aria-label="Cari pembuat atau mesin"
				bind:value={searchInput}
				oninput={() => debouncedSearch.trigger()}
			/>
		</div>
	</div>

	<div class="table-responsive">
		<table class="table table-hover app-table">
			<thead>
				<tr>
					<th>Pembuat KYT</th>
					<th>Mesin</th>
					<th>Tanggal Dibuat</th>
					<th>Pelapor</th>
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
				{:else if paginatedKyts.length === 0}
					<tr><td colspan="5" class="app-empty">Tidak ada KYT yang menunggu persetujuan.</td></tr>
				{:else}
					{#each paginatedKyts as item (item.kytId)}
						<tr>
							<td class="fw-medium">{item.createdByName}</td>
							<td>
								<div class="fw-medium">{item.machineName}</div>
								<div class="cell-sub tnum">ID KYT: {item.kytId}</div>
							</td>
							<td class="tnum text-nowrap">{formatServerDateTime(item.createdAt)}</td>
							<td>{item.reporterName}</td>
							<td class="col-actions">
								<button
									type="button"
									class="btn btn-sm btn-primary"
									onclick={() => (reviewingKyt = item)}
								>
									<i class="fas fa-search-plus"></i>Lihat
								</button>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<Pagination
		totalItems={pendingKyts.length}
		currentPage={safePage}
		{pageSize}
		itemLabel="dokumen KYT"
		onPageChange={(p) => updateQueryParams(page.url, { page: p }, QUERY_DEFAULTS)}
		onPageSizeChange={(s) =>
			updateQueryParams(page.url, { pageSize: s, page: 1 }, QUERY_DEFAULTS)}
	/>
</div>

{#if reviewingKyt}
	<ReviewKytModal
		kyt={reviewingKyt}
		{submitting}
		onapprove={handleApproveKyt}
		onreject={(item) => {
			rejectingKyt = item;
			reviewingKyt = null;
		}}
		onclose={() => (reviewingKyt = null)}
	/>
{/if}

{#if rejectingKyt}
	<RejectReasonModal
		title="Tolak KYT: {rejectingKyt.machineName}"
		subtitle="Dibuat oleh {rejectingKyt.createdByName}"
		inputId="rejKytReason"
		placeholder="Alasan KYT ditolak (minimal 3 karakter)..."
		submitLabel="Tolak KYT"
		{submitting}
		onsubmit={handleRejectKyt}
		onclose={() => {
			if (!submitting) rejectingKyt = null;
		}}
	/>
{/if}