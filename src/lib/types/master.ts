export type MachineStatus = 'Operasional' | 'Rusak' | 'Pending' | 'Pemeriksaan' | 'Perbaikan';

export interface DepartmentResponse {
	id: number;
	name: string;
	createdAt: string;
	updatedAt: string;
}

export interface LineResponse {
	id: number;
	name: string;
	departmentId: number;
	departmentName: string;
	createdAt: string;
	updatedAt: string;
}

export interface MachineAssignment {
	departmentId: number;
	lineId: number;
}

export interface MachineAssignmentResponse {
	departmentId: number;
	departmentName: string;
	lineId: number;
	lineName: string;
}

export interface MachineResponse {
	id: number;
	name: string;
	status: MachineStatus | string | null;
	createdAt: string;
	updatedAt: string;
	assignments: MachineAssignmentResponse[];
}