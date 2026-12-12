export interface DamageReportResponse {
	reportId: number;
	machineId: number;
	machineName: string;
	machineStatus: string | null;
	departmentId: number;
	departmentName: string;
	lineId: number;
	lineName: string;
	reportedById: number;
	reportedByName: string;
	reportedAt: string;
	status: boolean | null;
	description: string;
}

export interface RepairScheduleResponse {
	scheduleId: number;
	reportId: number;
	machineId: number;
	machineName: string;
	machineStatus: string | null;
	departmentId: number;
	departmentName: string;
	lineId: number;
	lineName: string;
	createdById: number;
	createdByName: string;
	createdAt: string;
	scheduleDate: string | null;
	approvalStatus: boolean | null;
	description: string;
	hasKytReport: boolean;
}

export interface KytTechnicianResponse {
	id: number;
	name: string;
	departmentId: number;
	departmentName: string;
}

export interface KytReportResponse {
	kytId: number;
	scheduleId: number;
	reportId: number;
	machineId: number;
	machineName: string;
	machineStatus: string | null;
	departmentId: number;
	departmentName: string;
	createdById: number;
	createdByName: string;
	createdAt: string;
	approvalStatus: boolean | null;
	dangerousMode: number;
	prepareProcess: string;
	preparePrediction: string;
	prepareControl: string;
	mainProcess: string;
	mainPrediction: string;
	mainControl: string;
	confirmProcess: string;
	confirmPrediction: string;
	confirmControl: string;
	analysis: string;
	description: string;
	action: string;
	reviewedById: number | null;
	reviewedByName: string | null;
	technicians: KytTechnicianResponse[];
}

export interface CreateKytReportRequest {
	scheduleId: number;
	dangerousMode: number;
	prepareProcess: string;
	preparePrediction: string;
	prepareControl: string;
	mainProcess: string;
	mainPrediction: string;
	mainControl: string;
	confirmProcess: string;
	confirmPrediction: string;
	confirmControl: string;
	analysis: string;
	description: string | null;
	action: string;
	technicianIds: number[];
}

export interface RepairLogResponse {
	logId: number;
	reportId: number;
	machineId: number;
	machineName: string;
	machineStatus: string | null;
	departmentId: number;
	departmentName: string;
	lineId: number;
	lineName: string;
	kytApprovalTime: string | null;
	repairCompletionTime: string | null;
	approvalStatus: boolean | null;
}

export interface NotificationResponse {
	id: number;
	type: string;
	title: string;
	message: string;
	referenceType: string;
	referenceId: number;
	isRead: boolean;
	readAt: string | null;
	createdAt: string;
}

export interface UnreadCountResponse {
	unreadCount: number;
}

export type TrackingStage =
	| 'MenungguValidasi'
	| 'Ditolak'
	| 'MenungguPenjadwalanUlang'
	| 'MenungguPersetujuanJadwal'
	| 'MenungguKyt'
	| 'MenungguReviewKyt'
	| 'KytDitolak'
	| 'SedangDiperbaiki'
	| 'Selesai';

export type TrackingEventState = 'Done' | 'Rejected' | 'Waiting';

export type TrackingEventCode =
	| 'ReportCreated'
	| 'ReportValidated'
	| 'ReportRejected'
	| 'ScheduleCreated'
	| 'ScheduleRejected'
	| 'KytSubmitted'
	| 'KytApproved'
	| 'KytRejected'
	| 'RepairCompleted'
	| 'Waiting';

export interface DamageReportTrackingSummaryResponse {
	reportId: number;
	machineId: number;
	machineName: string;
	machineStatus: string | null;
	departmentId: number;
	departmentName: string;
	lineId: number;
	lineName: string;
	reportedById: number;
	reportedByName: string;
	reportedAt: string;
	description: string;
	currentStage: TrackingStage;
	scheduleDate: string | null;
	repairCompletionTime: string | null;
	currentStageLabel: string;
	waitingForRole: string | null;
	isClosed: boolean;
	stepNumber: number;
	totalSteps: number;
}

export interface TrackingEventResponse {
	code: TrackingEventCode;
	title: string;
	state: TrackingEventState;
	occurredAt: string | null;
	actorName: string | null;
	actorRole: string | null;
	notes: string | null;
}

export interface DamageReportTrackingDetailResponse {
	report: DamageReportTrackingSummaryResponse;
	timeline: TrackingEventResponse[];
}

export interface DamageReportTrackingFilterRequest {
	cursor?: string;
	pageSize?: number;
	machineId?: number;
	lineId?: number;
	stage?: TrackingStage;
	isClosed?: boolean;
	search?: string;
	dateFrom?: string;
	dateTo?: string;
}