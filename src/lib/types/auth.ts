export type UserRole =
	| 'SuperAdmin'
	| 'Admin'
	| 'LeaderProduction'
	| 'ManagerProduction'
	| 'LeaderMaintenance'
	| 'ManagerMaintenance'
	| 'Technician';

export type SelfRegistrableRole = Exclude<UserRole, 'SuperAdmin' | 'Technician'>;

export interface UserResponse {
	id: number;
	name: string;
	userName: string | null;
	avatarUrl: string | null;
	phone: string | null;
	role: UserRole;
	isVerified: boolean;
	departmentId: number | null;
	departmentName: string | null;
	lineId: number | null;
	lineName: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface TechnicianResponse {
	id: number;
	name: string;
	role: UserRole;
	departmentId: number;
	departmentName: string;
	createdAt: string;
	updatedAt: string;
}

export interface AuthResponse {
	accessToken: string;
	tokenType: string;
	expiresInMinutes: number;
	refreshToken?: string | null; 
	user: UserResponse;
}

export interface LoginRequest {
	userName: string;
	password: string;
}

export interface RegisterRequest {
	name: string;
	userName: string;
	password: string;
	phone: string;
	role: SelfRegistrableRole;
	departmentId: number | null;
	lineId: number | null;
}

export interface UpdateUserProfileRequest {
	name: string;
	phone: string;
	avatarUrl?: string | null;
}

export interface ApproveUserRequest {
	isVerified: boolean;
	role: UserRole;
	departmentId: number | null;
	lineId: number | null;
}