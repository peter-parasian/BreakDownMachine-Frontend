<script lang="ts">
	import { untrack } from 'svelte';
	import Swal from 'sweetalert2';
	import { authApi } from '$lib/api/authApi';
	import { auth } from '$lib/state/auth.svelte';
	import { syncBadges } from '$lib/state/notifications.svelte';
	import type { UserResponse, UserRole } from '$lib/types/auth';
	import type { DepartmentResponse, LineResponse } from '$lib/types/master';
	import { ALL_EDITABLE_NON_TECH_ROLES, formatRoleLabel } from '$lib/utils/constants';

	interface Props {
		user: UserResponse;
		departments: DepartmentResponse[];
		lines: LineResponse[];
		updating: boolean;
		onupdated: () => Promise<void> | void;
		onclose: () => void;
	}

	let {
		user,
		departments,
		lines,
		updating = $bindable(false),
		onupdated,
		onclose
	}: Props = $props();

	let role = $state<UserRole>(untrack(() => user.role));
	let name = $state(untrack(() => user.name || ''));
	let phone = $state(untrack(() => user.phone || ''));
	let avatarUrl = $state(untrack(() => user.avatarUrl || ''));
	let departmentId = $state(untrack(() => (user.departmentId != null ? String(user.departmentId) : '')));
	let lineId = $state(untrack(() => (user.lineId != null ? String(user.lineId) : '')));
	let isVerified = $state(untrack(() => Boolean(user.isVerified)));

	let isTechnician = $derived(role === 'Technician');
	let isAdminRole = $derived(role === 'Admin' || role === 'SuperAdmin');
	let isLeaderProduction = $derived(role === 'LeaderProduction');
	let isEditingSelf = $derived(user.id === auth.user?.id);
	let filteredLines = $derived(
		departmentId ? lines.filter((l) => l.departmentId === Number(departmentId)) : []
	);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		updating = true;
		try {
			if (isTechnician) {
				const deptId = Number(departmentId);
				if (!deptId) throw new Error('Departemen teknisi wajib dipilih.');
				await authApi.updateTechnician(user.id, name, deptId);
			} else {
				await authApi.updateUserProfile(user.id, { name, phone, avatarUrl });
				const nextDeptId = departmentId ? Number(departmentId) : null;
				const nextLineId = isLeaderProduction && lineId ? Number(lineId) : null;
				const approvalOrScopeChanged =
					user.role !== role ||
					Boolean(user.isVerified) !== Boolean(isVerified) ||
					(user.departmentId ?? null) !== nextDeptId ||
					(user.lineId ?? null) !== nextLineId;

				if (!isEditingSelf || approvalOrScopeChanged) {
					await authApi.updateUserApproval(user.id, {
						isVerified,
						role,
						departmentId: nextDeptId,
						lineId: nextLineId
					});
					await syncBadges(auth.user?.role);
				}
				if (isEditingSelf) {
					await auth.refreshUser();
				}
			}
			await onupdated();
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Memperbarui User',
				text: (err as Error).message
			});
		} finally {
			updating = false;
		}
	}
</script>

<div
	class="modal fade show d-block bg-dark bg-opacity-50"
	tabindex="-1"
	role="dialog"
	aria-modal="true"
>
	<div class={['modal-dialog modal-dialog-centered', !isTechnician && 'modal-lg']}>
		<div class="modal-content">
			<form onsubmit={handleSubmit}>
				<div class="modal-header">
					<h2 class="modal-title">Edit User: {user.name}</h2>
					<button
						type="button"
						class="btn-close"
						onclick={onclose}
						disabled={updating}
						aria-label="Tutup"
					></button>
				</div>

				<div class="modal-body">
					<div class="row g-3">
						{#if isTechnician}
							<div class="col-12">
								<label for="editTechRole" class="form-label">Role</label>
								<input
									id="editTechRole"
									type="text"
									class="form-control"
									value={formatRoleLabel('Technician')}
									disabled
								/>
							</div>
							<div class="col-12">
								<label for="editTechName" class="form-label">Nama</label>
								<input
									id="editTechName"
									type="text"
									class="form-control"
									minlength="2"
									maxlength="100"
									bind:value={name}
									disabled={updating}
									required
								/>
							</div>
							<div class="col-12">
								<label for="editTechDept" class="form-label">Unit Bisnis / Departemen</label>
								<select
									id="editTechDept"
									class="form-select"
									bind:value={departmentId}
									disabled={updating}
									required
								>
									<option value="">Pilih departemen</option>
									{#each departments as dept (dept.id)}
										<option value={String(dept.id)}>{dept.name}</option>
									{/each}
								</select>
							</div>
						{:else}
							<div class="col-md-6">
								<label for="editUserRole" class="form-label">Role</label>
								<select
									id="editUserRole"
									class="form-select"
									bind:value={role}
									onchange={() => {
										if (role !== 'LeaderProduction') lineId = '';
									}}
									disabled={updating}
									required
								>
									{#each ALL_EDITABLE_NON_TECH_ROLES as r (r)}
										<option value={r}>{formatRoleLabel(r)}</option>
									{/each}
								</select>
							</div>
							<div class="col-md-6">
								<label for="editUserNameFull" class="form-label">Nama</label>
								<input
									id="editUserNameFull"
									type="text"
									class="form-control"
									minlength="2"
									maxlength="100"
									bind:value={name}
									disabled={updating}
									required
								/>
							</div>
							<div class="col-md-6">
								<label for="editUserUsername" class="form-label">Username</label>
								<input
									id="editUserUsername"
									type="text"
									class="form-control"
									value={user.userName || ''}
									disabled
								/>
							</div>
							<div class="col-md-6">
								<label for="editUserPhone" class="form-label">Nomor Telepon</label>
								<input
									id="editUserPhone"
									type="text"
									class="form-control"
									minlength="8"
									maxlength="20"
									pattern={'^\\+?[0-9]{8,15}$'}
									bind:value={phone}
									disabled={updating}
									required
								/>
							</div>
							<div class="col-12">
								<label for="editUserAvatar" class="form-label">Avatar URL (Opsional)</label>
								<input
									id="editUserAvatar"
									type="url"
									class="form-control"
									maxlength="500"
									placeholder="https://..."
									bind:value={avatarUrl}
									disabled={updating}
								/>
							</div>
							<div class="col-md-6">
								<label for="editUserDept" class="form-label">
									Unit Bisnis / Departemen {isAdminRole ? '(Opsional)' : ''}
								</label>
								<select
									id="editUserDept"
									class="form-select"
									bind:value={departmentId}
									onchange={() => (lineId = '')}
									disabled={updating}
									required={isVerified && !isAdminRole}
								>
									<option value="">{isAdminRole ? 'Tanpa departemen' : 'Pilih departemen'}</option>
									{#each departments as dept (dept.id)}
										<option value={String(dept.id)}>{dept.name}</option>
									{/each}
								</select>
							</div>
							{#if isLeaderProduction}
								<div class="col-md-6">
									<label for="editUserLine" class="form-label">Lini Produksi</label>
									<select
										id="editUserLine"
										class="form-select"
										bind:value={lineId}
										disabled={updating || !departmentId}
										required={isVerified}
									>
										<option value="">
											{!departmentId ? 'Pilih departemen dahulu' : 'Pilih lini produksi'}
										</option>
										{#each filteredLines as pl (pl.id)}
											<option value={String(pl.id)}>{pl.name}</option>
										{/each}
									</select>
								</div>
							{/if}
							<div class="col-12">
								<div class="form-check">
									<input
										id="editUserVerified"
										type="checkbox"
										class="form-check-input"
										bind:checked={isVerified}
										disabled={updating || isEditingSelf}
									/>
									<label for="editUserVerified" class="form-check-label">
										Akun terverifikasi (aktif)
									</label>
								</div>
							</div>
						{/if}
					</div>
				</div>

				<div class="modal-footer">
					<button
						type="button"
						class="btn btn-outline-secondary"
						onclick={onclose}
						disabled={updating}
					>
						Batal
					</button>
					<button type="submit" class="btn btn-primary" disabled={updating}>
						<i class="fas fa-save"></i>{updating ? 'Menyimpan...' : 'Simpan Perubahan'}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>