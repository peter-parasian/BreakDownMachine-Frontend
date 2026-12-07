import type { RegisterRequest } from '$lib/types/auth';

export const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;
export const PHONE_REGEX = /^\+?[0-9]{8,15}$/;

export type RegisterField =
	| 'name'
	| 'userName'
	| 'password'
	| 'phone'
	| 'role'
	| 'departmentId'
	| 'lineId';

export type RegisterFieldErrors = Partial<Record<RegisterField, string>>;

export function normalizePhone(raw: string): string {
	return raw.replace(/[\s\-().]/g, '');
}

export function validateRegisterForm(v: RegisterRequest): RegisterFieldErrors {
	const errors: RegisterFieldErrors = {};

	const name = v.name.trim();
	if (!name) errors.name = 'Nama wajib diisi.';
	else if (name.length < 2 || name.length > 100)
		errors.name = 'Nama harus antara 2 sampai 100 karakter.';

	const userName = v.userName.trim();
	if (!userName) errors.userName = 'Username wajib diisi.';
	else if (userName.length < 4 || userName.length > 50)
		errors.userName = 'Username harus antara 4 sampai 50 karakter.';
	else if (!USERNAME_REGEX.test(userName))
		errors.userName = 'Username hanya boleh huruf, angka, titik, underscore, atau tanda hubung.';

	if (!v.password) errors.password = 'Password wajib diisi.';
	else if (v.password.length < 8 || v.password.length > 100)
		errors.password = 'Password harus antara 8 sampai 100 karakter.';
	else if (!PASSWORD_REGEX.test(v.password))
		errors.password = 'Password wajib mengandung huruf besar, huruf kecil, dan angka.';

	const phone = normalizePhone(v.phone);
	if (!phone) errors.phone = 'Nomor telepon wajib diisi.';
	else if (!PHONE_REGEX.test(phone))
		errors.phone = 'Format nomor telepon tidak valid (8–15 digit, boleh diawali +).';

	if (!v.role) errors.role = 'Role wajib dipilih.';

	if (v.role && v.role !== 'Admin' && !v.departmentId)
		errors.departmentId = `Departemen wajib dipilih untuk role ini.`;

	if (v.role === 'LeaderProduction' && !v.lineId)
		errors.lineId = 'Lini produksi wajib dipilih untuk Leader Production.';

	return errors;
}

const SERVER_FIELD_MAP: Record<string, RegisterField> = {
	name: 'name',
	username: 'userName',
	password: 'password',
	phone: 'phone',
	role: 'role',
	departmentid: 'departmentId',
	lineid: 'lineId'
};

export function mapServerFieldErrors(errors?: Record<string, string[]>): RegisterFieldErrors {
	const result: RegisterFieldErrors = {};
	if (!errors) return result;
	for (const [key, messages] of Object.entries(errors)) {
		const last = key.split('.').pop()?.toLowerCase() ?? '';
		const field = SERVER_FIELD_MAP[last];
		if (field && messages?.length && !result[field]) {
			result[field] = messages[0];
		}
	}
	return result;
}