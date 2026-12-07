<script lang="ts">
	import Swal from 'sweetalert2';
	import { authApi } from '$lib/api/authApi';
	import { auth } from '$lib/state/auth.svelte';
	import { syncBadges } from '$lib/state/notifications.svelte';
	import type { UserRole } from '$lib/types/auth';
	import type { DepartmentResponse, LineResponse } from '$lib/types/master';
	import { ALL_CREATABLE_ROLES, formatRoleLabel } from '$lib/utils/constants';

	interface Props {
		departments: DepartmentResponse[];
		lines: LineResponse[];
		creating: boolean;
		oncreated: (createdName: string) => Promise<void> | void;
		onclose: () => void;
	}

	let { departments, lines, creating = $bindable(false), oncreated, onclose }: Props = $props();

	let role = $state<UserRole | ''>('');
	let name = $state('');
	let userName = $state('');
	let password = $state('');
	let phone = $state('');
	let departmentId = $state('');
	let lineId = $state('');
	let isVerified = $state(true);
	let showPassword = $state(false);

	let isTechnician = $derived(role === 'Technician');
	let isAdminRole = $derived(role === 'Admin' || role === 'SuperAdmin');
	let isLeaderProduction = $derived(role === 'LeaderProduction');
	let filteredLines = $derived(
		departmentId ? lines.filter((l) => l.departmentId === Number(departmentId)) : []
	);

	function handleRoleChange() {
		if (role === 'Technician') {
			userName = '';
			password = '';
			phone = '';
			lineId = '';
		} else {
			if (role === 'Admin') departmentId = '';
			if (role !== 'LeaderProduction') lineId = '';
		}
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!role) return;
		creating = true;
		try {
			if (isTechnician) {
				if (!departmentId) {
					throw new Error('Departemen wajib dipilih.');
				}
				await authApi.createTechnician(name, Number(departmentId));
			} else if (role !== 'SuperAdmin' && role !== 'Technician') {
				const deptId = departmentId ? Number(departmentId) : null;
				const lnId = isLeaderProduction && lineId ? Number(lineId) : null;
				const created = await authApi.register({
					name,
					userName,
					password,
					phone,
					role,
					departmentId: deptId,
					lineId: lnId
				});
				if (isVerified && created?.id) {
					await authApi.updateUserApproval(created.id, {
						isVerified: true,
						role,
						departmentId: deptId,
						lineId: lnId
					});
				}
				await syncBadges(auth.user?.role);
			}
			await oncreated(name.trim());
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menambah User',
				text: (err as Error).message
			});
		} finally {
			creating = false;
		}
	}
</script>

<div
	class="modal fade show d-block bg-dark bg-opacity-50"
	tabindex="-1"
	role="dialog"
	aria-modal="true"
>
	<div class={['modal-dialog modal-dialog-centered', !isTechnician && role && 'modal-lg']}>
		<div class="modal-content">
			<form onsubmit={handleSubmit}>
				<div class="modal-header">
					<h2 class="modal-title">Tambah User</h2>
					<button
						type="button"
						class="btn-close"
						onclick={onclose}
						disabled={creating}
						aria-label="Tutup"
					></button>
				</div>

				<div class="modal-body">
					<div class="row g-3">
						<div class={isTechnician || !role ? 'col-12' : 'col-md-6'}>
							<label for="addUserRole" class="form-label">Role</label>
							<select
								id="addUserRole"
								class="form-select"
								bind:value={role}
								onchange={handleRoleChange}
								disabled={creating}
								required
							>
								<option value="">Pilih role</option>
								{#each ALL_CREATABLE_ROLES as r (r)}
									<option value={r}>{formatRoleLabel(r)}</option>
								{/each}
							</select>
						</div>

						{#if role}
							<div class={isTechnician ? 'col-12' : 'col-md-6'}>
								<label for="addUserNameFull" class="form-label">Nama</label>
								<input
									id="addUserNameFull"
									type="text"
									class="form-control"
									minlength="2"
									maxlength="100"
									placeholder={isTechnician ? 'Contoh: Teknisi Pompa 3' : 'Nama lengkap pengguna'}
									bind:value={name}
									disabled={creating}
									required
								/>
							</div>
						{/if}

						{#if isTechnician}
							<div class="col-12">
								<label for="addTechDept" class="form-label">Unit Bisnis / Departemen</label>
								<select
									id="addTechDept"
									class="form-select"
									bind:value={departmentId}
									disabled={creating}
									required
								>
									<option value="">Pilih departemen</option>
									{#each departments as dept (dept.id)}
										<option value={String(dept.id)}>{dept.name}</option>
									{/each}
								</select>
							</div>
						{:else if role}
							<div class="col-md-6">
								<label for="addUserUsername" class="form-label">Username</label>
								<input
									id="addUserUsername"
									type="text"
									class="form-control"
									minlength="4"
									maxlength="50"
									pattern="^[a-zA-Z0-9._-]+$"
									placeholder="Contoh: budi.santoso"
									bind:value={userName}
									disabled={creating}
									required
								/>
							</div>

							<div class="col-md-6">
								<label for="addUserPhone" class="form-label">Nomor Telepon</label>
								<input
									id="addUserPhone"
									type="text"
									class="form-control"
									minlength="8"
									maxlength="20"
									pattern={'^\\+?[0-9]{8,15}$'}
									placeholder="08123456789"
									bind:value={phone}
									disabled={creating}
									required
								/>
							</div>

							<div class="col-12">
								<label for="addUserPassword" class="form-label">Password</label>
								<div class="input-group">
									<input
										id="addUserPassword"
										type={showPassword ? 'text' : 'password'}
										class="form-control"
										minlength="8"
										maxlength="100"
										pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$"
										placeholder="Min. 8 karakter (huruf besar, huruf kecil, dan angka)"
										bind:value={password}
										disabled={creating}
										required
									/>
									<button
										type="button"
										class="btn btn-outline-secondary"
										onclick={() => (showPassword = !showPassword)}
										aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
									>
										<i class={['fas', showPassword ? 'fa-eye-slash' : 'fa-eye']}></i>
									</button>
								</div>
							</div>

							<div class="col-md-6">
								<label for="addUserDept" class="form-label">
									Unit Bisnis / Departemen {isAdminRole ? '(Opsional)' : ''}
								</label>
								<select
									id="addUserDept"
									class="form-select"
									bind:value={departmentId}
									onchange={() => (lineId = '')}
									disabled={creating}
									required={!isAdminRole}
								>
									<option value="">{isAdminRole ? 'Tanpa departemen' : 'Pilih departemen'}</option>
									{#each departments as dept (dept.id)}
										<option value={String(dept.id)}>{dept.name}</option>
									{/each}
								</select>
							</div>

							{#if isLeaderProduction}
								<div class="col-md-6">
									<label for="addUserLine" class="form-label">Lini Produksi</label>
									<select
										id="addUserLine"
										class="form-select"
										bind:value={lineId}
										disabled={creating || !departmentId}
										required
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
										id="addUserVerified"
										type="checkbox"
										class="form-check-input"
										bind:checked={isVerified}
										disabled={creating}
									/>
									<label for="addUserVerified" class="form-check-label">
										Langsung verifikasi dan aktifkan akun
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
						disabled={creating}
					>
						Batal
					</button>
					<button type="submit" class="btn btn-primary" disabled={creating || !role}>
						<i class="fas fa-save"></i>{creating ? 'Menyimpan...' : 'Simpan User'}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>