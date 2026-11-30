<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Swal from 'sweetalert2';
	import { dashboardApi } from '$lib/api/dashboardApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import DashboardCharts from '$lib/features/dashboard/DashboardCharts.svelte';
	import ExportMaintenanceModal from '$lib/features/dashboard/ExportMaintenanceModal.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import type { DashboardDataMap, DashboardPeriod } from '$lib/types/dashboard';
	import { DASHBOARD_PERIODS } from '$lib/utils/constants';
	import { readQueryString, updateQueryParams } from '$lib/utils/queryParams';

	type TopChartKey = 'breakdownByLine' | 'repairTechnician' | 'repairTotal';
	const DEFAULT_TOP = 10;

	let loading = $state(true);
	let showExportModal = $state(false);
	let exporting = $state(false);
	let loadCtrl: AbortController | null = null;
	let loadSeq = 0;

	let selectedPeriod = $derived.by((): DashboardPeriod => {
		const raw = readQueryString(page.url.searchParams, 'period', 'Last7Days');
		return DASHBOARD_PERIODS.some((p) => p.value === raw) ? (raw as DashboardPeriod) : 'Last7Days';
	});

	let dashboardData = $state<DashboardDataMap>({
		machineStatus: null,
		breakdownTrend: null,
		breakdownByLine: null,
		repairTechnician: null,
		repairTotal: null
	});

	let topSelection = $state<Record<TopChartKey, number>>({
		breakdownByLine: DEFAULT_TOP,
		repairTechnician: DEFAULT_TOP,
		repairTotal: DEFAULT_TOP
	});
	let busy = $state<Record<TopChartKey, boolean>>({
		breakdownByLine: false,
		repairTechnician: false,
		repairTotal: false
	});

	let statusMap = $derived.by(() => {
		const map: Record<string, number> = {
			Operasional: 0,
			Rusak: 0,
			Pending: 0,
			Pemeriksaan: 0,
			Perbaikan: 0
		};
		for (const item of dashboardData.machineStatus?.items || []) {
			map[item.status] = item.count;
		}
		return map;
	});

	let totalMachines = $derived(dashboardData.machineStatus?.total ?? 0);

	const endpoints = {
		machineStatus: (s: AbortSignal) => dashboardApi.getMachineStatus(s),
		breakdownTrend: (s: AbortSignal) => dashboardApi.getBreakdownTrend(selectedPeriod, s),
		breakdownByLine: (s: AbortSignal) =>
			dashboardApi.getBreakdownByLine(selectedPeriod, topSelection.breakdownByLine, s),
		repairTechnician: (s: AbortSignal) =>
			dashboardApi.getRepairTechnician(selectedPeriod, topSelection.repairTechnician, s),
		repairTotal: (s: AbortSignal) =>
			dashboardApi.getRepairTotal(selectedPeriod, topSelection.repairTotal, s)
	};

	async function loadDashboard() {
		loadCtrl?.abort();
		const ctrl = (loadCtrl = new AbortController());
		const seq = ++loadSeq;
		loading = true;

		const keys = Object.keys(endpoints) as (keyof DashboardDataMap)[];
		const results = await Promise.allSettled(keys.map((k) => endpoints[k](ctrl.signal)));
		if (seq !== loadSeq || ctrl.signal.aborted) return;

		const next = {} as DashboardDataMap;
		const errors: string[] = [];
		results.forEach((res, i) => {
			const key = keys[i];
			if (res.status === 'fulfilled') {
				(next as unknown as Record<string, unknown>)[key] = res.value;
			} else if ((res.reason as Error)?.name !== 'AbortError') {
				(next as unknown as Record<string, unknown>)[key] = null;
				errors.push((res.reason as Error)?.message || 'Permintaan gagal.');
			}
		});

		dashboardData = next;
		loading = false;

		if (errors.length > 0) {
			void Swal.fire({
				icon: 'error',
				title: 'Sebagian Data Dashboard Gagal Dimuat',
				text: [...new Set(errors)].join(' ')
			});
		}
	}

	async function changeTop(key: TopChartKey, value: number) {
		const previous = topSelection[key];
		const seq = loadSeq;
		topSelection[key] = value;
		busy[key] = true;
		try {
			const ctrl = new AbortController();
			const res = await endpoints[key](ctrl.signal);
			if (seq === loadSeq) {
				dashboardData = { ...dashboardData, [key]: res };
			}
		} catch (err) {
			topSelection[key] = previous;
			if (seq === loadSeq && (err as Error).name !== 'AbortError') {
				void Swal.fire({
					icon: 'error',
					title: 'Gagal Memuat Grafik',
					text: (err as Error).message
				});
			}
		} finally {
			busy[key] = false;
		}
	}

	async function handleExportSubmit(startDate: string, endDate: string) {
		if (exporting || !startDate || !endDate) return;
		exporting = true;
		try {
			const { blob, filename } = await dashboardApi.exportMaintenanceExcel({
				start_date: startDate,
				end_date: endDate
			});

			const blobUrl = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = blobUrl;
			link.download = filename;
			document.body.appendChild(link);
			link.click();
			link.remove();
			URL.revokeObjectURL(blobUrl);

			showExportModal = false;
			void Swal.fire({
				icon: 'success',
				title: 'Export Berhasil',
				text: 'File Excel laporan maintenance berhasil diunduh.',
				timer: 1800,
				showConfirmButton: false
			});
		} catch (err) {
			if ((err as Error).name !== 'AbortError') {
				void Swal.fire({
					icon: 'error',
					title: 'Gagal Mengekspor Excel',
					text: (err as Error).message
				});
			}
		} finally {
			exporting = false;
		}
	}

	$effect(() => {
		const _period = selectedPeriod;
		untrack(() => void loadDashboard());
	});

	onMount(() => () => {
		loadSeq += 1;
		loadCtrl?.abort();
	});
</script>

{#snippet kpi(label: string, value: number, icon: string, tone: string)}
	<div class="col-6 col-xl-3">
		<div class="card h-100">
			<div class="card-body d-flex align-items-center justify-content-between gap-3">
				<div>
					<div class="text-body-secondary">{label}</div>
					<div class="app-kpi-value tnum">{value}</div>
				</div>
				<div class={['app-icon-box', `app-icon-box-${tone}`]}><i class={['fas', icon]}></i></div>
			</div>
		</div>
	</div>
{/snippet}

<PageHeader title="Dashboard">
	<select
		class="form-select form-select-sm"
		style="width: auto;"
		value={selectedPeriod}
		onchange={(e) =>
			updateQueryParams(page.url, { period: e.currentTarget.value }, { period: 'Last7Days' })}
		disabled={loading}
		aria-label="Periode dashboard"
	>
		{#each DASHBOARD_PERIODS as p (p.value)}
			<option value={p.value}>{p.label}</option>
		{/each}
	</select>
	{#if auth.user?.role === 'ManagerMaintenance'}
		<button
			type="button"
			class="btn btn-outline-secondary"
			onclick={() => (showExportModal = true)}
			disabled={exporting || loading}
		>
			<i class="fas fa-download"></i>Export
		</button>
	{/if}
	<button type="button" class="btn btn-primary" onclick={loadDashboard} disabled={loading}>
		<i class="fas fa-sync-alt"></i>Refresh
	</button>
</PageHeader>

{#if loading}
	<div class="card">
		<div class="card-body text-center py-5 text-body-secondary">
			<span class="spinner-border spinner-border-sm text-primary me-2" role="status"></span>
			Memuat data...
		</div>
	</div>
{:else}
	<div class="row g-3 mb-3">
		{@render kpi('Total Mesin', totalMachines, 'fa-server', 'primary')}
		{@render kpi('Operasional', statusMap.Operasional, 'fa-check-circle', 'success')}
		{@render kpi(
			'Rusak / Pending',
			statusMap.Rusak + statusMap.Pending + statusMap.Pemeriksaan,
			'fa-exclamation-triangle',
			'danger'
		)}
		{@render kpi('Dalam Perbaikan', statusMap.Perbaikan, 'fa-wrench', 'warning')}
	</div>

	<DashboardCharts
		{dashboardData}
		{selectedPeriod}
		{loading}
		{topSelection}
		{busy}
		onChangeTop={changeTop}
	/>
{/if}

{#if showExportModal}
	<ExportMaintenanceModal
		{exporting}
		onsubmit={handleExportSubmit}
		onclose={() => {
			if (!exporting) showExportModal = false;
		}}
	/>
{/if}