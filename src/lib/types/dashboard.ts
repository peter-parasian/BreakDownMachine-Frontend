export type DashboardPeriod = 'Today' | 'Last7Days' | 'LastMonth' | 'Last6Months' | 'LastYear';

export type TrendGranularity = 'Hour' | 'Day' | 'Week' | 'Month';

export interface MachineStatusItemResponse {
	status: string;
	count: number;
}

export interface MachineStatusResponse {
	asOf: string;
	total: number;
	items: MachineStatusItemResponse[];
}

export interface BreakdownTrendItemResponse {
	bucketStart: string;
	count: number;
}

export interface BreakdownTrendResponse {
	from: string;
	to: string;
	granularity: TrendGranularity;
	total: number;
	items: BreakdownTrendItemResponse[];
}

export interface BreakdownByLineItemResponse {
	lineId: number;
	lineName: string;
	departmentName: string;
	count: number;
}

export interface BreakdownByLineResponse {
	from: string;
	to: string;
	top: number;
	total: number;
	items: BreakdownByLineItemResponse[];
}

export interface RepairDurationItemResponse {
	machineId: number;
	machineName: string;
	durationHours: number;
	repairCount: number;
}

export interface RepairDurationResponse {
	from: string;
	to: string;
	top: number;
	unit: string;
	items: RepairDurationItemResponse[];
}

export interface DashboardDataMap {
	machineStatus: MachineStatusResponse | null;
	breakdownTrend: BreakdownTrendResponse | null;
	breakdownByLine: BreakdownByLineResponse | null;
	repairTechnician: RepairDurationResponse | null;
	repairTotal: RepairDurationResponse | null;
}