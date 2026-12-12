import type { SelfRegistrableRole, UserRole } from '$lib/types/auth';
import type { DashboardPeriod } from '$lib/types/dashboard';
import type { MachineStatus } from '$lib/types/master';
import type {
	DamageReportTrackingSummaryResponse,
	TrackingStage
} from '$lib/types/operations';

export const ROLES: UserRole[] = [
	'Admin',
	'LeaderProduction',
	'ManagerProduction',
	'LeaderMaintenance',
	'ManagerMaintenance'
];

export const SELF_REGISTRABLE_ROLES: SelfRegistrableRole[] = [
	'Admin',
	'LeaderProduction',
	'ManagerProduction',
	'LeaderMaintenance',
	'ManagerMaintenance'
];

export const ALL_CREATABLE_ROLES: UserRole[] = [...ROLES, 'Technician'];

export const ALL_EDITABLE_NON_TECH_ROLES: UserRole[] = ['SuperAdmin', ...ROLES];

export const ROLE_LABELS: Record<UserRole, string> = {
	SuperAdmin: 'Super Admin',
	Admin: 'Administrator',
	LeaderProduction: 'Leader Production',
	ManagerProduction: 'Manager Production',
	LeaderMaintenance: 'Leader Maintenance',
	ManagerMaintenance: 'Manager Maintenance',
	Technician: 'Teknisi'
};

export function formatRoleLabel(role: string | null | undefined): string {
	if (!role) return 'Guest';
	return ROLE_LABELS[role as UserRole] || role;
}

export const MACHINE_STATUSES: MachineStatus[] = [
	'Operasional',
	'Rusak',
	'Pending',
	'Pemeriksaan',
	'Perbaikan'
];

export const MACHINE_STATUS_BADGE_CLASS: Record<MachineStatus, string> = {
	Operasional: 'bg-success-subtle text-success-emphasis border border-success-subtle',
	Rusak: 'bg-danger-subtle text-danger-emphasis border border-danger-subtle',
	Pending: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
	Pemeriksaan: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
	Perbaikan: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle'
};

export function getMachineStatusBadgeClass(status: string | null | undefined): string {
	const normalized = (status || '').toLowerCase();
	if (normalized === 'operasional') return MACHINE_STATUS_BADGE_CLASS.Operasional;
	if (normalized === 'rusak') return MACHINE_STATUS_BADGE_CLASS.Rusak;
	return MACHINE_STATUS_BADGE_CLASS.Pending;
}

export const DANGEROUS_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
	{ value: 1, label: 'Tertabrak / Terjatuh' },
	{ value: 2, label: 'Sengatan Listrik' },
	{ value: 4, label: 'Terpental' },
	{ value: 8, label: 'Benda Berat 1' },
	{ value: 16, label: 'Benda Berat 2' },
	{ value: 32, label: 'Kandungan Kimia' },
	{ value: 64, label: 'Terjepit / Terlilit' }
];

export const DASHBOARD_PERIODS: ReadonlyArray<{ value: DashboardPeriod; label: string }> = [
	{ value: 'Today', label: 'Hari Ini' },
	{ value: 'Last7Days', label: '7 Hari Terakhir' },
	{ value: 'LastMonth', label: '1 Bulan Terakhir' },
	{ value: 'Last6Months', label: '6 Bulan Terakhir' },
	{ value: 'LastYear', label: '1 Tahun Terakhir' }
];

export interface TrackingStageMeta {
	value: TrackingStage;
	shortLabel: string;
	badgeClass: string;
	icon: string;
	isRejected?: boolean;
}

export const TRACKING_STAGE_META: Record<TrackingStage, TrackingStageMeta> = {
	MenungguValidasi: {
		value: 'MenungguValidasi',
		shortLabel: 'Menunggu Validasi',
		badgeClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
		icon: 'fa-hourglass-half'
	},
	Ditolak: {
		value: 'Ditolak',
		shortLabel: 'Laporan Ditolak',
		badgeClass: 'bg-danger-subtle text-danger-emphasis border border-danger-subtle',
		icon: 'fa-times-circle',
		isRejected: true
	},
	MenungguPenjadwalanUlang: {
		value: 'MenungguPenjadwalanUlang',
		shortLabel: 'Jadwalkan Ulang',
		badgeClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
		icon: 'fa-calendar-times'
	},
	MenungguPersetujuanJadwal: {
		value: 'MenungguPersetujuanJadwal',
		shortLabel: 'Persetujuan Jadwal',
		badgeClass: 'bg-info-subtle text-info-emphasis border border-info-subtle',
		icon: 'fa-calendar-check'
	},
	MenungguKyt: {
		value: 'MenungguKyt',
		shortLabel: 'Pengisian KYT',
		badgeClass: 'bg-info-subtle text-info-emphasis border border-info-subtle',
		icon: 'fa-file-medical-alt'
	},
	MenungguReviewKyt: {
		value: 'MenungguReviewKyt',
		shortLabel: 'Review KYT',
		badgeClass: 'bg-primary-subtle text-primary-text-emphasis border border-primary-subtle',
		icon: 'fa-clipboard-check'
	},
	KytDitolak: {
		value: 'KytDitolak',
		shortLabel: 'KYT Ditolak',
		badgeClass: 'bg-danger-subtle text-danger-emphasis border border-danger-subtle',
		icon: 'fa-exclamation-triangle',
		isRejected: true
	},
	SedangDiperbaiki: {
		value: 'SedangDiperbaiki',
		shortLabel: 'Sedang Diperbaiki',
		badgeClass: 'bg-primary-subtle text-primary-text-emphasis border border-primary-subtle',
		icon: 'fa-wrench'
	},
	Selesai: {
		value: 'Selesai',
		shortLabel: 'Selesai',
		badgeClass: 'bg-success-subtle text-success-emphasis border border-success-subtle',
		icon: 'fa-check-circle'
	}
};

export const TRACKING_STAGE_OPTIONS: TrackingStageMeta[] = Object.values(TRACKING_STAGE_META);

export const TRACKING_MACRO_STEPS: ReadonlyArray<{ step: number; label: string }> = [
	{ step: 1, label: 'Laporan & Validasi' },
	{ step: 2, label: 'Penjadwalan' },
	{ step: 3, label: 'Dokumen KYT' },
	{ step: 4, label: 'Perbaikan' },
	{ step: 5, label: 'Selesai' }
];

export function getTrackingStageMeta(stage: string): TrackingStageMeta {
	return (
		TRACKING_STAGE_META[stage as TrackingStage] ?? {
			value: 'MenungguValidasi',
			shortLabel: stage,
			badgeClass: 'bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle',
			icon: 'fa-info-circle'
		}
	);
}

export function resolveTrackingAction(
	item: DamageReportTrackingSummaryResponse,
	currentUserRole: string | undefined
): { href: string; label: string } | null {
	if (!currentUserRole || item.isClosed || item.waitingForRole !== currentUserRole) {
		return null;
	}

	switch (item.currentStage) {
		case 'MenungguValidasi':
		case 'MenungguPenjadwalanUlang':
			return { href: '/production/repair-schedules', label: 'Jadwalkan' };
		case 'MenungguPersetujuanJadwal':
		case 'MenungguKyt':
		case 'KytDitolak':
			return { href: '/maintenance/pending-approvals', label: 'Proses KYT' };
		case 'MenungguReviewKyt':
			return { href: '/maintenance/kyt-reviews', label: 'Review KYT' };
		case 'SedangDiperbaiki':
			return { href: '/maintenance/completed-repairs', label: 'Selesaikan' };
		default:
			return null;
	}
}