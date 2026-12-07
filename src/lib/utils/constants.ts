import type { SelfRegistrableRole, UserRole } from '$lib/types/auth';
import type { DashboardPeriod } from '$lib/types/dashboard';
import type { MachineStatus } from '$lib/types/master';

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