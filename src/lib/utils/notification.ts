import type { UserRole } from '$lib/types/auth';
import type { BadgeTone } from '$lib/types/common';

export interface NotificationBadgeConfig {
	icon: string;
	box: string;
	tone: BadgeTone;
}

export function getNotificationBadge(type: string | null | undefined): NotificationBadgeConfig {
	if (type?.includes('Rejected')) {
		return { icon: 'fa-exclamation-triangle', box: 'app-icon-box-danger', tone: 'danger' };
	}
	if (type?.includes('Approved') || type === 'RepairCompleted') {
		return { icon: 'fa-check-circle', box: 'app-icon-box-success', tone: 'success' };
	}
	return { icon: 'fa-info-circle', box: 'app-icon-box-primary', tone: 'primary' };
}

export function resolveNotificationTargetRoute(
	notif: { type: string; referenceType: string },
	role: UserRole | undefined
): string | null {
	if (notif.type === 'RepairCompleted' || !role) return null;

	if (notif.referenceType === 'DamageReport') {
		if (role === 'ManagerProduction') return '/production/repair-schedules';
		if (role === 'LeaderProduction') return '/production/report';
		if (role === 'LeaderMaintenance') return '/maintenance/completed-repairs';
	}
	if (notif.referenceType === 'RepairSchedule') {
		if (role === 'LeaderMaintenance') return '/maintenance/pending-approvals';
		if (role === 'ManagerProduction') return '/production/repair-schedules';
	}
	if (notif.referenceType === 'KytReport') {
		if (role === 'ManagerMaintenance') return '/maintenance/kyt-reviews';
		if (role === 'LeaderMaintenance') {
			return notif.type === 'KytReportApproved'
				? '/maintenance/completed-repairs'
				: '/maintenance/pending-approvals';
		}
	}
	return null;
}