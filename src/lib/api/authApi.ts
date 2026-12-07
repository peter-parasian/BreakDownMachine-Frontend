import { api, fetchAllPagedItems } from './client';
import type {
	ApproveUserRequest,
	AuthResponse,
	LoginRequest,
	RegisterRequest,
	TechnicianResponse,
	UpdateUserProfileRequest,
	UserResponse
} from '$lib/types/auth';
import type { PagedResponse } from '$lib/types/common';
import type { DepartmentResponse, LineResponse } from '$lib/types/master';
import { normalizePhone } from '$lib/utils/validation';

export const authApi = {
	login(payload: LoginRequest, signal?: AbortSignal) {
		return api<AuthResponse>('/api/v1/auth/login', {
			method: 'POST',
			auth: false,
			retryOn401: false,
			signal,
			body: {
				userName: payload.userName.trim().toLowerCase(), 
				password: payload.password
			}
		});
	},

	register(payload: RegisterRequest, signal?: AbortSignal) {
		return api<UserResponse>('/api/v1/auth/register', {
			method: 'POST',
			auth: false,
			retryOn401: false,
			signal,
			body: {
				name: payload.name.trim(),
				userName: payload.userName.trim().toLowerCase(),
				password: payload.password,
				phone: normalizePhone(payload.phone),
				role: payload.role,
				departmentId: payload.departmentId ? Number(payload.departmentId) : null,
				lineId: payload.lineId ? Number(payload.lineId) : null
			}
		});
	},

	logout() {
		return api<null>('/api/v1/auth/logout', {
			method: 'POST',
			auth: false,
			retryOn401: false,
			body: {}
		});
	},

	getPublicDepartments(signal?: AbortSignal) {
		return fetchAllPagedItems<DepartmentResponse>(
			(q) => api('/api/v1/auth/departments', { query: q, auth: false, signal }),
			{ sortBy: 'name', sortDirection: 'asc' }
		);
	},

	getPublicLines(departmentId?: number, signal?: AbortSignal) {
		return fetchAllPagedItems<LineResponse>(
			(q) => api('/api/v1/auth/lines', { query: q, auth: false, signal }),
			{ departmentId, sortBy: 'name', sortDirection: 'asc' }
		);
	},

	getMe(signal?: AbortSignal) {
		return api<UserResponse>('/api/v1/users/me', { signal });
	},

	getUsers(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<PagedResponse<UserResponse>>('/api/v1/users', { query: filter, signal });
	},

	getAllUsers(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllPagedItems<UserResponse>((q) => this.getUsers(q, signal), {
			sortBy: 'createdat',
			sortDirection: 'desc',
			...filter
		});
	},

	getAllUnverifiedUsers(signal?: AbortSignal) {
		return fetchAllPagedItems<UserResponse>((q) => this.getUsers(q, signal), {
			isVerified: false,
			sortBy: 'createdat',
			sortDirection: 'desc'
		});
	},

	updateUserProfile(id: number, payload: UpdateUserProfileRequest) {
		return api<null>(`/api/v1/users/${id}/profile`, {
			method: 'PUT',
			body: {
				name: payload.name.trim(),
				phone: payload.phone.trim(),
				avatarUrl: payload.avatarUrl?.trim() ? payload.avatarUrl.trim() : null
			}
		});
	},

	updateUserApproval(id: number, payload: ApproveUserRequest) {
		return api<null>(`/api/v1/users/${id}/approval`, {
			method: 'PUT',
			body: {
				isVerified: Boolean(payload.isVerified),
				role: payload.role,
				departmentId: payload.departmentId ? Number(payload.departmentId) : null,
				lineId: payload.lineId ? Number(payload.lineId) : null
			}
		});
	},

	deleteUser(id: number) {
		return api<null>(`/api/v1/users/${id}`, { method: 'DELETE' });
	},

	getTechnicians(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<PagedResponse<TechnicianResponse>>('/api/v1/users/technicians', {
			query: filter,
			signal
		});
	},

	getAllTechnicians(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllPagedItems<TechnicianResponse>((q) => this.getTechnicians(q, signal), {
			sortBy: 'name',
			sortDirection: 'asc',
			...filter
		});
	},

	createTechnician(name: string, departmentId: number) {
		return api<TechnicianResponse>('/api/v1/users/technicians', {
			method: 'POST',
			body: { name: name.trim(), departmentId: Number(departmentId) }
		});
	},

	updateTechnician(id: number, name: string, departmentId: number) {
		return api<null>(`/api/v1/users/technicians/${id}`, {
			method: 'PUT',
			body: { name: name.trim(), departmentId: Number(departmentId) }
		});
	},

	deleteTechnician(id: number) {
		return api<null>(`/api/v1/users/technicians/${id}`, { method: 'DELETE' });
	}
};