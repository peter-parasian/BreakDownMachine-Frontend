<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { Chart, ChartConfiguration } from 'chart.js';
	import { themeState } from '$lib/state/theme.svelte';
	import type { DashboardDataMap, DashboardPeriod } from '$lib/types/dashboard';
	import { DASHBOARD_PERIODS } from '$lib/utils/constants';
	import {
		buildLineChartConfig,
		buildRepairChartConfig,
		buildStatusChartConfig,
		buildTrendChartConfig
	} from './chartConfig';

	type TopChartKey = 'breakdownByLine' | 'repairTechnician' | 'repairTotal';
	type ChartKey = keyof DashboardDataMap;

	interface Props {
		dashboardData: DashboardDataMap;
		selectedPeriod: DashboardPeriod;
		loading: boolean;
		topSelection: Record<TopChartKey, number>;
		busy: Record<TopChartKey, boolean>;
		onChangeTop: (key: TopChartKey, value: number) => void;
	}

	let { dashboardData, selectedPeriod, loading, topSelection, busy, onChangeTop }: Props = $props();

	const TOP_OPTIONS = [5, 10, 20];

	let statusCanvas = $state<HTMLCanvasElement | null>(null);
	let trendCanvas = $state<HTMLCanvasElement | null>(null);
	let lineCanvas = $state<HTMLCanvasElement | null>(null);
	let repairTotalCanvas = $state<HTMLCanvasElement | null>(null);
	let repairTechnicianCanvas = $state<HTMLCanvasElement | null>(null);

	let charts: Partial<Record<ChartKey, Chart>> = {};
	let ChartCtor: typeof Chart | null = null;

	function isEmpty(key: ChartKey): boolean {
		const d = dashboardData[key];
		if (!d) return true;
		if ('total' in d && (key === 'machineStatus' || key === 'breakdownTrend')) {
			return (d.total ?? 0) === 0;
		}
		return (d.items?.length ?? 0) === 0;
	}

	function emptyMessage(key: ChartKey): string {
		if (!dashboardData[key]) return 'Data tidak dapat dimuat.';
		return key === 'machineStatus'
			? 'Belum ada mesin terdaftar.'
			: 'Tidak ada data pada periode ini.';
	}

	function barChartHeight(key: TopChartKey): number {
		const n = dashboardData[key]?.items?.length ?? 0;
		return Math.max(280, n * 28 + 48);
	}

	function mountChart(key: ChartKey, canvas: HTMLCanvasElement | null, config: ChartConfiguration) {
		charts[key]?.destroy();
		delete charts[key];
		if (!canvas || !ChartCtor) return;
		charts[key] = new ChartCtor(canvas, config);
	}

	function renderAll() {
		if (!ChartCtor) return;
		ChartCtor.defaults.font.family = getComputedStyle(document.body).fontFamily;
		ChartCtor.defaults.font.size = 12;
		const theme = themeState.mode;

		mountChart(
			'machineStatus',
			statusCanvas,
			buildStatusChartConfig(dashboardData.machineStatus, theme) as ChartConfiguration
		);
		mountChart(
			'breakdownTrend',
			trendCanvas,
			buildTrendChartConfig(dashboardData.breakdownTrend, theme) as ChartConfiguration
		);
		mountChart(
			'breakdownByLine',
			lineCanvas,
			buildLineChartConfig(dashboardData.breakdownByLine, theme) as ChartConfiguration
		);
		mountChart(
			'repairTotal',
			repairTotalCanvas,
			buildRepairChartConfig(
				dashboardData.repairTotal,
				'rgba(59, 130, 246, 0.85)',
				theme
			) as ChartConfiguration
		);
		mountChart(
			'repairTechnician',
			repairTechnicianCanvas,
			buildRepairChartConfig(
				dashboardData.repairTechnician,
				'rgba(16, 185, 129, 0.85)',
				theme
			) as ChartConfiguration
		);
	}

	onMount(() => {
		let active = true;
		void import('chart.js/auto').then(({ default: ChartLib }) => {
			if (!active) return;
			ChartCtor = ChartLib;
			renderAll();
		});
		return () => {
			active = false;
			Object.values(charts).forEach((c) => c?.destroy());
			charts = {};
		};
	});

	$effect(() => {
		const _theme = themeState.mode;
		const _data = dashboardData;
		untrack(() => renderAll());
	});
</script>

{#snippet topSelect(key: TopChartKey)}
	<select
		class="form-select form-select-sm"
		style="width: auto;"
		value={topSelection[key]}
		onchange={(e) => onChangeTop(key, Number(e.currentTarget.value))}
		disabled={loading || busy[key]}
		aria-label="Jumlah data teratas"
	>
		{#each TOP_OPTIONS as n (n)}
			<option value={n}>Top {n}</option>
		{/each}
	</select>
{/snippet}

{#snippet emptyOverlay(key: ChartKey)}
	{#if isEmpty(key)}
		<div class="position-absolute top-50 start-50 translate-middle text-center text-body-secondary">
			{emptyMessage(key)}
		</div>
	{/if}
{/snippet}

<div class="row g-3">
	<div class="col-lg-5">
		<div class="card h-100">
			<div class="card-header app-card-header"><h2 class="app-card-title">Status Mesin</h2></div>
			<div class="card-body">
				<div class="app-chart">
					<canvas bind:this={statusCanvas}></canvas>
					{@render emptyOverlay('machineStatus')}
				</div>
			</div>
		</div>
	</div>

	<div class="col-lg-7">
		<div class="card h-100">
			<div class="card-header app-card-header">
				<h2 class="app-card-title">
					Tren Kerusakan · {DASHBOARD_PERIODS.find((p) => p.value === selectedPeriod)?.label}
				</h2>
			</div>
			<div class="card-body">
				<div class="app-chart">
					<canvas bind:this={trendCanvas}></canvas>
					{@render emptyOverlay('breakdownTrend')}
				</div>
			</div>
		</div>
	</div>

	<div class="col-lg-6">
		<div class="card h-100">
			<div class="card-header app-card-header">
				<h2 class="app-card-title">Kerusakan per Lini</h2>
				{@render topSelect('breakdownByLine')}
			</div>
			<div class="card-body">
				<div
					class={['app-chart', busy.breakdownByLine && 'opacity-50']}
					style:height="{barChartHeight('breakdownByLine')}px"
				>
					<canvas bind:this={lineCanvas}></canvas>
					{@render emptyOverlay('breakdownByLine')}
				</div>
			</div>
		</div>
	</div>

	<div class="col-lg-6">
		<div class="card h-100">
			<div class="card-header app-card-header">
				<h2 class="app-card-title">Total Waktu Perbaikan (Lapor–Selesai)</h2>
				{@render topSelect('repairTotal')}
			</div>
			<div class="card-body">
				<div
					class={['app-chart', busy.repairTotal && 'opacity-50']}
					style:height="{barChartHeight('repairTotal')}px"
				>
					<canvas bind:this={repairTotalCanvas}></canvas>
					{@render emptyOverlay('repairTotal')}
				</div>
			</div>
		</div>
	</div>

	<div class="col-12">
		<div class="card h-100">
			<div class="card-header app-card-header">
				<h2 class="app-card-title">Waktu Pengerjaan Teknisi (KYT–Selesai)</h2>
				{@render topSelect('repairTechnician')}
			</div>
			<div class="card-body">
				<div
					class={['app-chart', busy.repairTechnician && 'opacity-50']}
					style:height="{barChartHeight('repairTechnician')}px"
				>
					<canvas bind:this={repairTechnicianCanvas}></canvas>
					{@render emptyOverlay('repairTechnician')}
				</div>
			</div>
		</div>
	</div>
</div>