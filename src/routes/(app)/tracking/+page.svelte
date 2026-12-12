<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { operationsApi } from '$lib/api/operationsApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import TrackingDetailModal from '$lib/features/tracking/TrackingDetailModal.svelte';
	import TrackingProgressBar from '$lib/features/tracking/TrackingProgressBar.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import { notificationState } from '$lib/state/notifications.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { DamageReportTrackingSummaryResponse } from '$lib/types/operations';
	import {
		TRACKING_STAGE_OPTIONS,
		formatRoleLabel,
		getMachineStatusBadgeClass,
		getTrackingStageMeta,
		resolveTrackingAction
	} from '$lib/utils/constants';
	import {
		formatServerDate,
		formatServerTime,
		getTimeAgo,
		localDateString
	} from '$lib/utils/date';
	import {
		createDebouncedCallback,
		readQueryInt,
		readQueryString,
		updateQueryParams
	} from '$lib/utils/queryParams';

	type StatusTab = 'all' | 'active' | 'mine' | 'closed';

	function getDefaultDateFrom(): string {
		const d = new Date();
		d.setDate(d.getDate() - 29);
		return localDateString(d);
	}

	const DEFAULT_DATE_FROM = getDefaultDateFrom();
	const DEFAULT_DATE_TO = localDateString();
	const QUERY_DEFAULTS = {
		tab: 'all',
		stage: '',
		lineId: '',
		machineId: '',
		search: '',
		dateFrom: DEFAULT_DATE_FROM,
		dateTo: DEFAULT_DATE_TO,
		pageSize: 20
	};

	let items = $state.raw<DamageReportTrackingSummaryResponse[]>([]);
	let nextCursor = $state<string | null>(null);
	let hasMore = $state(false);
	let loading = $state(true);
	let loadingMore = $state(false);
	let errorMessage = $state<string | null>(null);

	let activeReportId = $state<number | null>(null);
	let activeSummary = $state<DamageReportTrackingSummaryResponse | null>(null);

	let activeCtrl: AbortController | null = null;

	let user = $derived(auth.user);
	let isLeaderProduction = $derived(user?.role === 'LeaderProduction');

	let activeTab = $derived(
		(readQueryString(page.url.searchParams, 'tab', 'all') as StatusTab) || 'all'
	);
	let selectedStage = $derived(readQueryString(page.url.searchParams, 'stage', ''));
	let selectedLineId = $derived(readQueryString(page.url.searchParams, 'lineId', ''));
	let selectedMachineId = $derived(readQueryString(page.url.searchParams, 'machineId', ''));
	let urlSearch = $derived(readQueryString(page.url.searchParams, 'search', ''));
	let dateFrom = $derived(readQueryString(page.url.searchParams, 'dateFrom', DEFAULT_DATE_FROM));
	let dateTo = $derived(readQueryString(page.url.searchParams, 'dateTo', DEFAULT_DATE_TO));
	let pageSize = $derived(readQueryInt(page.url.searchParams, 'pageSize', 20));

	let searchInput = $state('');
	$effect(() => {
		searchInput = urlSearch;
	});

	let trimmedSearch = $derived(searchInput.trim());
	let isSearchTooShort = $derived(trimmedSearch.length > 0 && trimmedSearch.length < 3);

	const debouncedSearch = createDebouncedCallback(() => {
		const trimmed = searchInput.trim();
		if (trimmed.length > 0 && trimmed.length < 3) return;
		void updateQueryParams(page.url, { search: trimmed }, QUERY_DEFAULTS);
	}, 350);

	let lineOptions = $derived.by(() => {
		const map = new Map<number, string>();
		for (const item of items) {
			map.set(item.lineId, item.lineName);
		}
		return Array.from(map, ([id, name]) => ({ id: String(id), name })).sort((a, b) =>
			a.name.localeCompare(b.name, 'id')
		);
	});

	let machineOptions = $derived.by(() => {
		const map = new Map<number, { id: string; name: string; lineId: string }>();
		for (const item of items) {
			if (selectedLineId && String(item.lineId) !== selectedLineId) continue;
			map.set(item.machineId, {
				id: String(item.machineId),
				name: item.machineName,
				lineId: String(item.lineId)
			});
		}
		return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'id'));
	});

	let visibleItems = $derived.by(() => {
		const currentRole = user?.role;
		if (activeTab === 'mine' && currentRole) {
			return items.filter((item) => !item.isClosed && item.waitingForRole === currentRole);
		}
		return items;
	});

	let stats = $derived.by(() => {
		const currentRole = user?.role;
		let running = 0;
		let myAction = 0;
		let completed = 0;
		for (const item of items) {
			if (item.currentStage === 'Selesai') completed++;
			if (!item.isClosed) {
				running++;
				if (currentRole && item.waitingForRole === currentRole) {
					myAction++;
				}
			}
		}
		return {
			totalLoaded: items.length,
			running,
			myAction,
			completed
		};
	});

	let hasActiveFilters = $derived(
		activeTab !== 'all' ||
			selectedStage !== '' ||
			selectedLineId !== '' ||
			selectedMachineId !== '' ||
			urlSearch !== '' ||
			dateFrom !== DEFAULT_DATE_FROM ||
			dateTo !== DEFAULT_DATE_TO
	);

	function buildApiFilter(cursor?: string): Record<string, unknown> {
		const filter: Record<string, unknown> = {
			pageSize,
			dateFrom,
			dateTo
		};
		if (cursor) filter.cursor = cursor;
		if (selectedLineId) filter.lineId = Number(selectedLineId);
		if (selectedMachineId) filter.machineId = Number(selectedMachineId);

		if (selectedStage) {
			filter.stage = selectedStage;
		} else if (activeTab === 'active' || activeTab === 'mine') {
			filter.isClosed = false;
		} else if (activeTab === 'closed') {
			filter.isClosed = true;
		}

		if (urlSearch.trim().length >= 3) {
			filter.search = urlSearch.trim();
		}

		return filter;
	}

	async function loadInitial(options: { silent?: boolean } = {}) {
		activeCtrl?.abort();
		const ctrl = (activeCtrl = new AbortController());

		if (!options.silent) {
			loading = true;
		}
		errorMessage = null;

		try {
			const res = await operationsApi.getDamageReportTracking(buildApiFilter(), ctrl.signal);
			if (ctrl.signal.aborted) return;
			items = res.items ?? [];
			nextCursor = res.nextCursor ?? null;
			hasMore = Boolean(res.hasMore && res.nextCursor);
		} catch (e) {
			if ((e as Error).name !== 'AbortError' && !ctrl.signal.aborted) {
				errorMessage = (e as Error).message;
			}
		} finally {
			if (!ctrl.signal.aborted && !options.silent) {
				loading = false;
			}
		}
	}

	async function loadMore() {
		if (!hasMore || !nextCursor || loadingMore) return;
		loadingMore = true;
		try {
			const res = await operationsApi.getDamageReportTracking(buildApiFilter(nextCursor));
			const existingIds = new Set(items.map((i) => i.reportId));
			const appended = (res.items ?? []).filter((i) => !existingIds.has(i.reportId));
			items = [...items, ...appended];
			nextCursor = res.nextCursor ?? null;
			hasMore = Boolean(res.hasMore && res.nextCursor);
		} catch (e) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Memuat Data Berikutnya',
				text: (e as Error).message
			});
		} finally {
			loadingMore = false;
		}
	}

	function applyDatePreset(days: number) {
		const end = new Date();
		const start = new Date();
		start.setDate(end.getDate() - (days - 1));
		void updateQueryParams(
			page.url,
			{ dateFrom: localDateString(start), dateTo: localDateString(end) },
			QUERY_DEFAULTS
		);
	}

	function handleDateRangeChange(nextFrom: string, nextTo: string) {
		if (!nextFrom || !nextTo) return;
		if (nextFrom > nextTo) {
			void Swal.fire({
				icon: 'warning',
				title: 'Rentang Tanggal Tidak Valid',
				text: 'Tanggal mulai tidak boleh lebih besar dari tanggal akhir.'
			});
			return;
		}
		const diffDays =
			Math.round(
				(new Date(`${nextTo}T00:00:00`).getTime() - new Date(`${nextFrom}T00:00:00`).getTime()) /
					86_400_000
			) + 1;
		if (diffDays > 366) {
			void Swal.fire({
				icon: 'warning',
				title: 'Rentang Tanggal Melebihi Batas',
				text: 'Maksimal rentang pencarian adalah 366 hari.'
			});
			return;
		}
		void updateQueryParams(page.url, { dateFrom: nextFrom, dateTo: nextTo }, QUERY_DEFAULTS);
	}

	function resetAllFilters() {
		searchInput = '';
		void updateQueryParams(
			page.url,
			{
				tab: 'all',
				stage: '',
				lineId: '',
				machineId: '',
				search: '',
				dateFrom: DEFAULT_DATE_FROM,
				dateTo: DEFAULT_DATE_TO
			},
			QUERY_DEFAULTS
		);
	}

	function openDetail(item: DamageReportTrackingSummaryResponse) {
		activeSummary = item;
		activeReportId = item.reportId;
	}

	function closeDetail() {
		activeReportId = null;
		activeSummary = null;
	}

	let filterKey = $derived(
		`${activeTab}|${selectedStage}|${selectedLineId}|${selectedMachineId}|${urlSearch}|${dateFrom}|${dateTo}|${pageSize}`
	);

	$effect(() => {
		void filterKey;
		untrack(() => void loadInitial());
	});

	onMount(() => {
		// Dukungan deep-link ?reportId=... saat halaman pertama kali dibuka
		const initialReportId = readQueryInt(page.url.searchParams, 'reportId', 0);
		if (initialReportId > 0) {
			activeReportId = initialReportId;
			const cleanedUrl = new URL(window.location.href);
			cleanedUrl.searchParams.delete('reportId');
			window.history.replaceState(window.history.state, '', cleanedUrl.toString());
		}

		const unsub = subscribeTableSync((silent = true) => loadInitial({ silent }), {
			isPaused: () => loadingMore || activeReportId !== null
		});
		return () => {
			unsub();
			debouncedSearch.cancel();
			activeCtrl?.abort();
		};
	});

	let seenNotifTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenNotifTick) return;
		seenNotifTick = tick;
		if (!loadingMore && activeReportId === null) {
			untrack(() => void loadInitial({ silent: true }));
		}
	});
</script>

<PageHeader title="Pelacakan Kasus Kerusakan">
	<span class="app-tag app-tag-primary">
		<i class={['fas', isLeaderProduction ? 'fa-user-check' : 'fa-building']}></i>
		{#if isLeaderProduction}
			Laporan Saya · {user?.departmentName ?? 'Unit Bisnis'}
		{:else}
			Semua Mesin · {user?.departmentName ?? 'Unit Bisnis'}
		{/if}
	</span>

	{#if isLeaderProduction}
		<a href="/production/report" class="btn btn-sm btn-primary">
			<i class="fas fa-plus"></i>
			Lapor Kerusakan
		</a>
	{/if}
</PageHeader>

<div class="row g-3 mb-3">
	<div class="col-6 col-xl-3">
		<div class="card h-100">
			<div class="card-body d-flex align-items-center gap-3">
				<div class="app-icon-box app-icon-box-primary">
					<i class="fas fa-clipboard-list"></i>
				</div>
				<div>
					<div class="cell-sub">Kasus Ditampilkan</div>
					<div class="app-kpi-value tnum">
						{stats.totalLoaded}{#if hasMore}+{/if}
					</div>
				</div>
			</div>
		</div>
	</div>

	<div class="col-6 col-xl-3">
		<div class="card h-100">
			<div class="card-body d-flex align-items-center gap-3">
				<div class="app-icon-box app-icon-box-warning">
					<i class="fas fa-cogs"></i>
				</div>
				<div>
					<div class="cell-sub">Sedang Berjalan</div>
					<div class="app-kpi-value tnum">{stats.running}</div>
				</div>
			</div>
		</div>
	</div>

	<div class="col-6 col-xl-3">
		<div class="card h-100">
			<div class="card-body d-flex align-items-center gap-3">
				<div class="app-icon-box app-icon-box-danger">
					<i class="fas fa-user-clock"></i>
				</div>
				<div>
					<div class="cell-sub">
						{isLeaderProduction ? 'Menunggu Proses Tim' : 'Butuh Tindakan Saya'}
					</div>
					<div class="app-kpi-value tnum">
						{isLeaderProduction ? stats.running : stats.myAction}
					</div>
				</div>
			</div>
		</div>
	</div>

	<div class="col-6 col-xl-3">
		<div class="card h-100">
			<div class="card-body d-flex align-items-center gap-3">
				<div class="app-icon-box app-icon-box-success">
					<i class="fas fa-check-circle"></i>
				</div>
				<div>
					<div class="cell-sub">Perbaikan Selesai</div>
					<div class="app-kpi-value tnum">{stats.completed}</div>
				</div>
			</div>
		</div>
	</div>
</div>

<div class="card overflow-hidden">
	<div class="card-header app-card-header">
		<div class="d-flex align-items-center flex-wrap gap-2">
			<div class="app-segmented app-segmented-text" role="tablist" aria-label="Filter status kasus">
				<button
					type="button"
					class={[activeTab === 'all' && !selectedStage && 'active']}
					onclick={() => updateQueryParams(page.url, { tab: 'all', stage: '' }, QUERY_DEFAULTS)}
				>
					Semua
				</button>
				<button
					type="button"
					class={[activeTab === 'active' && !selectedStage && 'active']}
					onclick={() =>
						updateQueryParams(page.url, { tab: 'active', stage: '' }, QUERY_DEFAULTS)}
				>
					Berjalan
				</button>
				{#if !isLeaderProduction}
					<button
						type="button"
						class={[activeTab === 'mine' && !selectedStage && 'active']}
						onclick={() =>
							updateQueryParams(page.url, { tab: 'mine', stage: '' }, QUERY_DEFAULTS)}
					>
						Tindakan Saya
						{#if stats.myAction > 0}
							<span class="app-count">{stats.myAction}</span>
						{/if}
					</button>
				{/if}
				<button
					type="button"
					class={[activeTab === 'closed' && !selectedStage && 'active']}
					onclick={() =>
						updateQueryParams(page.url, { tab: 'closed', stage: '' }, QUERY_DEFAULTS)}
				>
					Selesai / Ditolak
				</button>
			</div>
		</div>

		<div class="d-flex align-items-center flex-wrap gap-2">
			<div>
				<div class="app-search">
					<i class="fas fa-search"></i>
					<input
						type="text"
						class="form-control form-control-sm"
						placeholder="Cari mesin / kerusakan..."
						aria-label="Cari mesin atau deskripsi kerusakan"
						bind:value={searchInput}
						oninput={() => debouncedSearch.trigger()}
					/>
				</div>
				{#if isSearchTooShort}
					<div class="text-warning-emphasis mt-1" style="font-size: 0.72rem;">
						Ketik minimal 3 karakter untuk mencari
					</div>
				{/if}
			</div>

			<button
				type="button"
				class="btn btn-sm btn-icon btn-outline-secondary"
				onclick={() => void loadInitial()}
				title="Muat ulang data"
				aria-label="Muat ulang data"
			>
				<i class={['fas fa-sync-alt', loading && 'fa-spin']}></i>
			</button>
		</div>
	</div>

	<div class="px-3 py-2 border-bottom bg-body-tertiary">
		<div class="row g-2 align-items-end">
			<div class="col-12 col-sm-6 col-lg-3">
				<label for="filterStage" class="form-label mb-1">Tahap Proses</label>
				<select
					id="filterStage"
					class="form-select form-select-sm"
					value={selectedStage}
					onchange={(e) =>
						updateQueryParams(
							page.url,
							{
								stage: (e.currentTarget as HTMLSelectElement).value,
								tab: 'all'
							},
							QUERY_DEFAULTS
						)}
				>
					<option value="">Semua Tahap</option>
					{#each TRACKING_STAGE_OPTIONS as opt (opt.value)}
						<option value={opt.value}>{opt.shortLabel}</option>
					{/each}
				</select>
			</div>

			<div class="col-6 col-sm-3 col-lg-2">
				<label for="filterLine" class="form-label mb-1">Lini Produksi</label>
				<select
					id="filterLine"
					class="form-select form-select-sm"
					value={selectedLineId}
					onchange={(e) =>
						updateQueryParams(
							page.url,
							{
								lineId: (e.currentTarget as HTMLSelectElement).value,
								machineId: ''
							},
							QUERY_DEFAULTS
						)}
				>
					<option value="">Semua Lini</option>
					{#each lineOptions as line (line.id)}
						<option value={line.id}>{line.name}</option>
					{/each}
				</select>
			</div>

			<div class="col-6 col-sm-3 col-lg-2">
				<label for="filterMachine" class="form-label mb-1">Mesin</label>
				<select
					id="filterMachine"
					class="form-select form-select-sm"
					value={selectedMachineId}
					onchange={(e) =>
						updateQueryParams(
							page.url,
							{ machineId: (e.currentTarget as HTMLSelectElement).value },
							QUERY_DEFAULTS
						)}
				>
					<option value="">Semua Mesin</option>
					{#each machineOptions as machine (machine.id)}
						<option value={machine.id}>{machine.name}</option>
					{/each}
				</select>
			</div>

			<div class="col-6 col-sm-4 col-lg-2">
				<label for="filterDateFrom" class="form-label mb-1">Dari Tanggal</label>
				<input
					id="filterDateFrom"
					type="date"
					class="form-control form-control-sm tnum"
					value={dateFrom}
					max={dateTo}
					onchange={(e) =>
						handleDateRangeChange((e.currentTarget as HTMLInputElement).value, dateTo)}
				/>
			</div>

			<div class="col-6 col-sm-4 col-lg-2">
				<label for="filterDateTo" class="form-label mb-1">Sampai Tanggal</label>
				<input
					id="filterDateTo"
					type="date"
					class="form-control form-control-sm tnum"
					value={dateTo}
					min={dateFrom}
					onchange={(e) =>
						handleDateRangeChange(dateFrom, (e.currentTarget as HTMLInputElement).value)}
				/>
			</div>

			<div class="col-12 col-sm-4 col-lg-1 d-flex justify-content-lg-end">
				{#if hasActiveFilters}
					<button
						type="button"
						class="btn btn-sm btn-outline-secondary w-100"
						onclick={resetAllFilters}
						title="Reset semua filter"
					>
						Reset
					</button>
				{/if}
			</div>
		</div>

		<div class="d-flex align-items-center flex-wrap gap-2 mt-2">
			<span class="cell-sub">Rentang cepat:</span>
			<button
				type="button"
				class="btn btn-sm btn-link p-0"
				onclick={() => applyDatePreset(7)}
			>
				7 Hari
			</button>
			<span class="cell-sub">·</span>
			<button
				type="button"
				class="btn btn-sm btn-link p-0"
				onclick={() => applyDatePreset(30)}
			>
				30 Hari
			</button>
			<span class="cell-sub">·</span>
			<button
				type="button"
				class="btn btn-sm btn-link p-0"
				onclick={() => applyDatePreset(90)}
			>
				90 Hari
			</button>
			<span class="cell-sub">·</span>
			<button
				type="button"
				class="btn btn-sm btn-link p-0"
				onclick={() => applyDatePreset(365)}
			>
				1 Tahun
			</button>
		</div>
	</div>

	{#if errorMessage}
		<div class="alert alert-danger m-3 mb-0" role="alert">
			<i class="fas fa-exclamation-triangle me-2"></i>
			{errorMessage}
		</div>
	{/if}

	<div class="table-responsive">
		<table class="table table-hover app-table">
			<thead>
				<tr>
					<th class="col-date">ID & Lapor</th>
					<th>Mesin & Lini</th>
					<th class="cell-wide">Kerusakan</th>
					<th>Pelapor</th>
					<th style="min-width: 15rem;">Progres & Tahap Saat Ini</th>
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
							Memuat data pelacakan...
						</td>
					</tr>
				{:else if visibleItems.length === 0}
					<tr>
						<td colspan="6" class="app-empty">
							Tidak ada laporan kerusakan yang sesuai dengan filter saat ini.
						</td>
					</tr>
				{:else}
					{#each visibleItems as item (item.reportId)}
						{@const stageMeta = getTrackingStageMeta(item.currentStage)}
						{@const actionLink = resolveTrackingAction(item, user?.role)}
						<tr>
							<td class="col-date tnum">
								<div class="fw-semibold">#{item.reportId}</div>
								<div class="cell-sub">
									{formatServerDate(item.reportedAt, {
										day: '2-digit',
										month: 'short',
										year: 'numeric'
									})}
								</div>
								<div class="cell-sub">
									{formatServerTime(item.reportedAt)} · {getTimeAgo(item.reportedAt)}
								</div>
							</td>

							<td>
								<div class="d-flex align-items-center gap-2 flex-wrap">
									<span class="fw-medium">{item.machineName}</span>
									{#if !item.isClosed && item.machineStatus}
										<span class={['badge', getMachineStatusBadgeClass(item.machineStatus)]}>
											{item.machineStatus}
										</span>
									{/if}
								</div>
								<div class="cell-sub">{item.lineName}</div>
							</td>

							<td class="cell-wide text-body-secondary">
								<div
									style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;"
									title={item.description}
								>
									{item.description}
								</div>
								{#if item.scheduleDate}
									<div class="cell-sub mt-1 tnum">
										<i class="fas fa-calendar-day me-1"></i>
										Jadwal: {formatServerDate(item.scheduleDate, {
											day: '2-digit',
											month: 'short',
											year: 'numeric'
										})}
									</div>
								{/if}
							</td>

							<td>
								<div class="fw-medium">{item.reportedByName}</div>
								{#if item.reportedById === user?.id}
									<span class="app-tag app-tag-primary mt-1">Anda</span>
								{/if}
							</td>

							<td>
								<div class="d-flex align-items-center justify-content-between gap-2 mb-1">
									<span class={['badge', stageMeta.badgeClass]}>
										<i class={['fas', stageMeta.icon, 'me-1']}></i>
										{stageMeta.shortLabel}
									</span>
									<span class="cell-sub tnum">
										{item.stepNumber}/{item.totalSteps}
									</span>
								</div>

								<TrackingProgressBar
									currentStage={item.currentStage}
									stepNumber={item.stepNumber}
									totalSteps={item.totalSteps}
								/>

								{#if item.waitingForRole}
									<div class="cell-sub mt-1">
										PIC: <span class="text-body fw-medium">{formatRoleLabel(item.waitingForRole)}</span>
									</div>
								{:else if item.repairCompletionTime}
									<div class="cell-sub mt-1 tnum">
										Selesai {formatServerDate(item.repairCompletionTime, {
											day: '2-digit',
											month: 'short',
											year: 'numeric'
										})}
									</div>
								{/if}
							</td>

							<td class="col-actions">
								<div class="app-row-actions">
									{#if actionLink}
										<a href={actionLink.href} class="btn btn-sm btn-primary">
											{actionLink.label}
										</a>
									{/if}
									<button
										type="button"
										class="btn btn-sm btn-outline-secondary"
										onclick={() => openDetail(item)}
									>
										<i class="fas fa-route"></i>
										Lacak
									</button>
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<div class="app-table-footer">
		<span class="text-body-secondary">
			Menampilkan <strong class="text-body fw-medium tnum">{visibleItems.length}</strong> kasus
			{#if hasMore}
				<span>(masih ada data berikutnya)</span>
			{/if}
		</span>

		<div class="d-flex align-items-center flex-wrap gap-3">
			<div class="d-flex align-items-center gap-2">
				<label for="trackingPageSize" class="mb-0 text-body-secondary">Per muat</label>
				<select
					id="trackingPageSize"
					class="form-select form-select-sm"
					style="width: auto;"
					value={pageSize}
					onchange={(e) =>
						updateQueryParams(
							page.url,
							{ pageSize: Number((e.currentTarget as HTMLSelectElement).value) },
							QUERY_DEFAULTS
						)}
				>
					{#each [10, 20, 50, 100] as opt (opt)}
						<option value={opt}>{opt}</option>
					{/each}
				</select>
			</div>

			{#if hasMore}
				<button
					type="button"
					class="btn btn-sm btn-outline-primary"
					disabled={loadingMore}
					onclick={loadMore}
				>
					{#if loadingMore}
						<span class="spinner-border spinner-border-sm me-1" role="status"></span>
						Memuat...
					{:else}
						<i class="fas fa-chevron-down"></i>
						Muat Lebih Banyak
					{/if}
				</button>
			{/if}
		</div>
	</div>
</div>

{#if activeReportId !== null}
	<TrackingDetailModal
		reportId={activeReportId}
		initialSummary={activeSummary}
		onclose={closeDetail}
	/>
{/if}