import type { ChartConfiguration } from 'chart.js';
import type { ThemeMode } from '$lib/types/common';
import type {
	BreakdownByLineResponse,
	BreakdownTrendResponse,
	MachineStatusResponse,
	RepairDurationResponse
} from '$lib/types/dashboard';
import { formatBucketLabel } from '$lib/utils/date';

const STATUS_CHART = [
	{ status: 'Operasional', color: '#10b981' },
	{ status: 'Rusak', color: '#ef4444' },
	{ status: 'Pemeriksaan', color: '#8b5cf6' },
	{ status: 'Perbaikan', color: '#f59e0b' },
	{ status: 'Pending', color: '#3b82f6' }
] as const;

export function getChartTheme(theme: ThemeMode) {
	const isDark = theme === 'dark';
	return {
		textColor: isDark ? '#9ca3af' : '#64748b',
		gridColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)',
		surfaceBorder: isDark ? '#111827' : '#ffffff'
	};
}

export function buildStatusChartConfig(
	data: MachineStatusResponse | null,
	theme: ThemeMode
): ChartConfiguration<'doughnut'> {
	const { textColor, surfaceBorder } = getChartTheme(theme);
	const counts: Record<string, number> = Object.fromEntries(
		STATUS_CHART.map((s) => [s.status, 0])
	);
	for (const item of data?.items || []) {
		if (item.status in counts) counts[item.status] = item.count;
	}

	return {
		type: 'doughnut',
		data: {
			labels: STATUS_CHART.map((s) => s.status),
			datasets: [
				{
					data: STATUS_CHART.map((s) => counts[s.status]),
					backgroundColor: STATUS_CHART.map((s) => s.color),
					borderColor: surfaceBorder,
					borderWidth: 2
				}
			]
		},
		options: {
			responsive: true,
			maintainAspectRatio: false,
			cutout: '70%',
			plugins: {
				legend: {
					position: 'bottom',
					labels: { color: textColor, padding: 12, usePointStyle: true, boxWidth: 8 }
				}
			}
		}
	};
}

export function buildTrendChartConfig(
	data: BreakdownTrendResponse | null,
	theme: ThemeMode
): ChartConfiguration<'line'> {
	const { textColor, gridColor } = getChartTheme(theme);
	const trendItems = data?.items || [];
	const granularity = data?.granularity || 'Day';

	return {
		type: 'line',
		data: {
			labels: trendItems.map((item) => formatBucketLabel(item.bucketStart, granularity)),
			datasets: [
				{
					label: 'Jumlah Kerusakan',
					data: trendItems.map((item) => item.count),
					borderColor: '#ef4444',
					backgroundColor: 'rgba(239, 68, 68, 0.12)',
					fill: true,
					tension: 0.35,
					pointRadius: 3,
					pointHoverRadius: 5
				}
			]
		},
		options: {
			responsive: true,
			maintainAspectRatio: false,
			scales: {
				x: { ticks: { color: textColor }, grid: { display: false } },
				y: {
					beginAtZero: true,
					ticks: { stepSize: 1, color: textColor },
					grid: { color: gridColor }
				}
			},
			plugins: { legend: { display: false } }
		}
	};
}

export function buildLineChartConfig(
	data: BreakdownByLineResponse | null,
	theme: ThemeMode
): ChartConfiguration<'bar'> {
	const { textColor, gridColor } = getChartTheme(theme);
	const lineItems = data?.items || [];

	return {
		type: 'bar',
		data: {
			labels: lineItems.map((l) => l.lineName),
			datasets: [
				{
					label: 'Jumlah Kerusakan',
					data: lineItems.map((l) => l.count),
					backgroundColor: 'rgba(245, 158, 11, 0.85)',
					borderRadius: 4,
					maxBarThickness: 24
				}
			]
		},
		options: {
			indexAxis: 'y',
			responsive: true,
			maintainAspectRatio: false,
			scales: {
				x: {
					beginAtZero: true,
					ticks: { stepSize: 1, color: textColor },
					grid: { color: gridColor }
				},
				y: { ticks: { color: textColor, autoSkip: false }, grid: { display: false } }
			},
			plugins: {
				legend: { display: false },
				tooltip: {
					callbacks: {
						afterLabel: (ctx) => `Departemen: ${lineItems[ctx.dataIndex]?.departmentName || '-'}`
					}
				}
			}
		}
	};
}

export function buildRepairChartConfig(
	data: RepairDurationResponse | null,
	color: string,
	theme: ThemeMode
): ChartConfiguration<'bar'> {
	const { textColor, gridColor } = getChartTheme(theme);
	const repairItems = data?.items || [];
	const durationUnit = data?.unit || 'jam';

	return {
		type: 'bar',
		data: {
			labels: repairItems.map((r) => r.machineName),
			datasets: [
				{
					label: `Durasi (${durationUnit})`,
					data: repairItems.map((r) => r.durationHours),
					backgroundColor: color,
					borderRadius: 4,
					maxBarThickness: 24
				}
			]
		},
		options: {
			indexAxis: 'y',
			responsive: true,
			maintainAspectRatio: false,
			scales: {
				x: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } },
				y: { ticks: { color: textColor, autoSkip: false }, grid: { display: false } }
			},
			plugins: {
				legend: { display: false },
				tooltip: {
					callbacks: {
						afterLabel: (ctx) => {
							const item = repairItems[ctx.dataIndex];
							return item ? `${item.repairCount} perbaikan` : '';
						}
					}
				}
			}
		}
	};
}