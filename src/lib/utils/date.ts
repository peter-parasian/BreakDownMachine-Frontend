import type { DashboardPeriod } from '$lib/types/dashboard';

const HAS_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/i;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function parseServerDate(value: string | Date | null | undefined): Date | null {
	if (!value) return null;
	if (value instanceof Date) return value;
	const str = String(value);
	const normalized = str.includes('T') && !HAS_TIMEZONE.test(str) ? `${str}Z` : str;
	const date = new Date(normalized);
	return Number.isNaN(date.getTime()) ? null : date;
}

export function formatServerDate(
	value: string | Date | null | undefined,
	options?: Intl.DateTimeFormatOptions
): string {
	const date = parseServerDate(value);
	return date ? date.toLocaleDateString('id-ID', options) : '-';
}

export function formatServerTime(value: string | Date | null | undefined): string {
	const date = parseServerDate(value);
	return date ? date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
}

export function formatServerDateTime(value: string | Date | null | undefined): string {
	const date = parseServerDate(value);
	return date ? date.toLocaleString('id-ID') : '-';
}

export function getTimeAgo(isoString: string | null | undefined): string {
	const created = parseServerDate(isoString);
	if (!created) return '-';
	const diffSec = Math.floor((Date.now() - created.getTime()) / 1000);
	if (diffSec < 60) return 'Baru saja';
	if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit lalu`;
	if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
	return `${Math.floor(diffSec / 86400)} hari lalu`;
}

export function localDateString(date = new Date()): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function parseServerLocal(iso: string): Date {
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso));
	if (!m) return new Date(iso);
	return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])));
}

export function formatBucketLabel(bucketStartIso: string, granularity: string): string {
	const date = parseServerLocal(bucketStartIso);
	if (granularity === 'Hour') {
		return date.toLocaleTimeString('id-ID', {
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'UTC'
		});
	}
	if (granularity === 'Month') {
		return date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });
	}
	return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

function toWibDateOnly(utcMs: number): string {
	const wibDate = new Date(utcMs + WIB_OFFSET_MS);
	const y = wibDate.getUTCFullYear();
	const m = String(wibDate.getUTCMonth() + 1).padStart(2, '0');
	const d = String(wibDate.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function getExportDateRangeForPeriod(period: DashboardPeriod): {
	start_date: string;
	end_date: string;
} {
	const nowMs = Date.now();
	const wibNow = new Date(nowMs + WIB_OFFSET_MS);
	const end_date = toWibDateOnly(nowMs);

	const startWib = new Date(
		Date.UTC(wibNow.getUTCFullYear(), wibNow.getUTCMonth(), wibNow.getUTCDate())
	);

	switch (period) {
		case 'Today':
			break;
		case 'Last7Days':
			startWib.setUTCDate(startWib.getUTCDate() - 6);
			break;
		case 'LastMonth':
			startWib.setUTCMonth(startWib.getUTCMonth() - 1);
			break;
		case 'Last6Months':
			startWib.setUTCMonth(startWib.getUTCMonth() - 6);
			break;
		case 'LastYear':
			startWib.setUTCFullYear(startWib.getUTCFullYear() - 1);
			break;
	}

	const y = startWib.getUTCFullYear();
	const m = String(startWib.getUTCMonth() + 1).padStart(2, '0');
	const d = String(startWib.getUTCDate()).padStart(2, '0');

	return {
		start_date: `${y}-${m}-${d}`,
		end_date
	};
}