import { api, apiDownload } from './client';
import type {
	BreakdownByLineResponse,
	BreakdownTrendResponse,
	DashboardPeriod,
	MachineStatusResponse,
	RepairDurationResponse
} from '$lib/types/dashboard';

export const dashboardApi = {
	getMachineStatus(signal?: AbortSignal) {
		return api<MachineStatusResponse>('/api/v1/dashboard/machine-status', { signal });
	},

	getBreakdownTrend(period: DashboardPeriod = 'Last7Days', signal?: AbortSignal) {
		return api<BreakdownTrendResponse>('/api/v1/dashboard/breakdown-trend', {
			query: { period },
			signal
		});
	},

	getBreakdownByLine(
		period: DashboardPeriod = 'Last7Days',
		top = 10,
		signal?: AbortSignal
	) {
		return api<BreakdownByLineResponse>('/api/v1/dashboard/breakdown-by-line', {
			query: { period, top },
			signal
		});
	},

	getRepairTechnician(
		period: DashboardPeriod = 'Last7Days',
		top = 10,
		signal?: AbortSignal
	) {
		return api<RepairDurationResponse>('/api/v1/dashboard/repair-technician', {
			query: { period, top },
			signal
		});
	},

	getRepairTotal(
		period: DashboardPeriod = 'Last7Days',
		top = 10,
		signal?: AbortSignal
	) {
		return api<RepairDurationResponse>('/api/v1/dashboard/repair-total', {
			query: { period, top },
			signal
		});
	},

	exportMaintenanceExcel(
		params: { start_date?: string; end_date?: string } = {},
		signal?: AbortSignal
	) {
		return apiDownload('/api/v1/maintenance-exports', {
			query: params,
			signal,
			fallbackFilename: `Laporan_Maintenance_${new Date().toISOString().slice(0, 10)}.xlsx`
		});
	}
};