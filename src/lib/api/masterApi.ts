import { api, fetchAllPagedItems } from './client';
import type { PagedResponse } from '$lib/types/common';
import type {
	DepartmentResponse,
	LineResponse,
	MachineAssignment,
	MachineResponse
} from '$lib/types/master';

export const masterApi = {
	getDepartments(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<PagedResponse<DepartmentResponse>>('/api/v1/departments', {
			query: filter,
			signal
		});
	},

	getAllDepartments(signal?: AbortSignal) {
		return fetchAllPagedItems<DepartmentResponse>((q) => this.getDepartments(q, signal), {
			sortBy: 'name',
			sortDirection: 'asc'
		});
	},

	createDepartment(name: string) {
		return api<DepartmentResponse>('/api/v1/departments', {
			method: 'POST',
			body: { name: name.trim() }
		});
	},

	updateDepartment(id: number, name: string) {
		return api<null>(`/api/v1/departments/${id}`, {
			method: 'PUT',
			body: { name: name.trim() }
		});
	},

	deleteDepartment(id: number) {
		return api<null>(`/api/v1/departments/${id}`, { method: 'DELETE' });
	},

	getLines(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<PagedResponse<LineResponse>>('/api/v1/lines', { query: filter, signal });
	},

	getAllLines(departmentId?: number, signal?: AbortSignal) {
		return fetchAllPagedItems<LineResponse>((q) => this.getLines(q, signal), {
			departmentId,
			sortBy: 'name',
			sortDirection: 'asc'
		});
	},

	createLine(name: string, departmentId: number | string) {
		return api<LineResponse>('/api/v1/lines', {
			method: 'POST',
			body: { name: name.trim(), departmentId: Number(departmentId) }
		});
	},

	updateLine(id: number, name: string, departmentId: number | string) {
		return api<null>(`/api/v1/lines/${id}`, {
			method: 'PUT',
			body: { name: name.trim(), departmentId: Number(departmentId) }
		});
	},

	deleteLine(id: number) {
		return api<null>(`/api/v1/lines/${id}`, { method: 'DELETE' });
	},

	getMachines(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return api<PagedResponse<MachineResponse>>('/api/v1/machines', { query: filter, signal });
	},

	getAllMachines(filter: Record<string, unknown> = {}, signal?: AbortSignal) {
		return fetchAllPagedItems<MachineResponse>((q) => this.getMachines(q, signal), {
			...filter,
			sortBy: 'name',
			sortDirection: 'asc'
		});
	},

	createMachine(name: string, assignments: MachineAssignment[], status = 'Operasional') {
		return api<MachineResponse>('/api/v1/machines', {
			method: 'POST',
			body: {
				name: name.trim(),
				status,
				assignments: assignments.map((a) => ({
					departmentId: Number(a.departmentId),
					lineId: Number(a.lineId)
				}))
			}
		});
	},

	updateMachine(
		id: number,
		payload: { name: string; status: string; assignments: MachineAssignment[] }
	) {
		return api<null>(`/api/v1/machines/${id}`, {
			method: 'PUT',
			body: payload
		});
	},

	deleteMachine(id: number) {
		return api<null>(`/api/v1/machines/${id}`, { method: 'DELETE' });
	}
};