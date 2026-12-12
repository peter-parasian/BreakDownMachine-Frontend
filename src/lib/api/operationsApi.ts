import { api, fetchAllCursorItems } from './client';
import type { CursorPagedResponse } from '$lib/types/common';
import type {
	CreateKytReportRequest,
	DamageReportResponse,
	DamageReportTrackingDetailResponse,
	DamageReportTrackingSummaryResponse,
	KytReportResponse,
	NotificationResponse,
	RepairLogResponse,
	RepairScheduleResponse,
	UnreadCountResponse
} from '$lib/types/operations';

export const operationsApi = {
	getDamageReports(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<CursorPagedResponse<DamageReportResponse>>('/api/v1/damage-reports', {
			query: filter,
			signal
		});
	},

	getAllDamageReports(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllCursorItems<DamageReportResponse>(
			(q) => this.getDamageReports(q, signal),
			filter
		);
	},

	createDamageReport(machineId: number | string, description: string) {
		return api<DamageReportResponse>('/api/v1/damage-reports', {
			method: 'POST',
			body: { machineId: Number(machineId), description: description.trim() }
		});
	},

	rejectDamageReport(reportId: number, reason: string) {
		return api<null>(`/api/v1/damage-reports/${reportId}/reject`, {
			method: 'POST',
			body: { reason: reason.trim() }
		});
	},

	getDamageReportTracking(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<CursorPagedResponse<DamageReportTrackingSummaryResponse>>(
			'/api/v1/damage-reports/tracking',
			{
				query: filter,
				signal
			}
		);
	},

	getDamageReportTrackingDetail(reportId: number, signal?: AbortSignal) {
		return api<DamageReportTrackingDetailResponse>(
			`/api/v1/damage-reports/${reportId}/tracking`,
			{ signal }
		);
	},

	getRepairSchedules(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<CursorPagedResponse<RepairScheduleResponse>>('/api/v1/repair-schedules', {
			query: filter,
			signal
		});
	},

	getAllRepairSchedules(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllCursorItems<RepairScheduleResponse>(
			(q) => this.getRepairSchedules(q, signal),
			filter
		);
	},

	createRepairSchedule(reportId: number, scheduleDate: string, description: string) {
		const isoDate = scheduleDate.includes('T')
			? scheduleDate
			: new Date(`${scheduleDate}T00:00:00`).toISOString();

		return api<RepairScheduleResponse>('/api/v1/repair-schedules', {
			method: 'POST',
			body: { reportId: Number(reportId), scheduleDate: isoDate, description: description.trim() }
		});
	},

	rejectRepairSchedule(scheduleId: number, reason: string) {
		return api<null>(`/api/v1/repair-schedules/${scheduleId}/reject`, {
			method: 'POST',
			body: { reason: reason.trim() }
		});
	},

	getKytReports(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<CursorPagedResponse<KytReportResponse>>('/api/v1/kyt-reports', {
			query: filter,
			signal
		});
	},

	getAllKytReports(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllCursorItems<KytReportResponse>((q) => this.getKytReports(q, signal), filter);
	},

	createKytReport(payload: CreateKytReportRequest) {
		return api<KytReportResponse>('/api/v1/kyt-reports', {
			method: 'POST',
			body: {
				scheduleId: Number(payload.scheduleId),
				dangerousMode: Number(payload.dangerousMode),
				prepareProcess: payload.prepareProcess.trim(),
				preparePrediction: payload.preparePrediction.trim(),
				prepareControl: payload.prepareControl.trim(),
				mainProcess: payload.mainProcess.trim(),
				mainPrediction: payload.mainPrediction.trim(),
				mainControl: payload.mainControl.trim(),
				confirmProcess: payload.confirmProcess.trim(),
				confirmPrediction: payload.confirmPrediction.trim(),
				confirmControl: payload.confirmControl.trim(),
				analysis: payload.analysis.trim(),
				description: payload.description ? payload.description.trim() : null,
				action: payload.action.trim(),
				technicianIds: (payload.technicianIds || []).map((id) => Number(id))
			}
		});
	},

	approveKytReport(kytId: number) {
		return api<null>(`/api/v1/kyt-reports/${kytId}/approve`, { method: 'POST' });
	},

	rejectKytReport(kytId: number, reason: string) {
		return api<null>(`/api/v1/kyt-reports/${kytId}/reject`, {
			method: 'POST',
			body: { reason: reason.trim() }
		});
	},

	getRepairLogs(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<CursorPagedResponse<RepairLogResponse>>('/api/v1/repair-logs', {
			query: filter,
			signal
		});
	},

	getAllRepairLogs(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllCursorItems<RepairLogResponse>((q) => this.getRepairLogs(q, signal), filter);
	},

	completeRepairLog(logId: number) {
		return api<null>(`/api/v1/repair-logs/${logId}/complete`, { method: 'POST' });
	},

	getNotifications(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<CursorPagedResponse<NotificationResponse>>('/api/v1/notifications', {
			query: filter,
			signal
		});
	},

	getAllNotifications(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllCursorItems<NotificationResponse>(
			(q) => this.getNotifications(q, signal),
			filter
		);
	},

	getUnreadCount(signal?: AbortSignal) {
		return api<UnreadCountResponse>('/api/v1/notifications/unread-count', { signal });
	},

	markNotificationRead(id: number) {
		return api<null>(`/api/v1/notifications/${id}/read`, { method: 'POST' });
	},

	markAllNotificationsRead() {
		return api<null>('/api/v1/notifications/read-all', { method: 'POST' });
	}
};