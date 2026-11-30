<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import Swal from 'sweetalert2';
	import { authApi } from '$lib/api/authApi';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import AuthBrandPanel from '$lib/features/auth/AuthBrandPanel.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { themeState } from '$lib/state/theme.svelte';
	import type { UserRole } from '$lib/types/auth';
	import type { DepartmentResponse, LineResponse } from '$lib/types/master';
	import { formatRoleLabel, ROLES } from '$lib/utils/constants';

	let name = $state('');
	let userName = $state('');
	let phone = $state('');
	let departmentId = $state('');
	let role = $state<UserRole | ''>('');
	let lineId = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let submitting = $state(false);
	let errorMsg = $state('');

	const departmentsRes = new Resource<DepartmentResponse[], void>((_, signal) =>
		authApi.getPublicDepartments(signal)
	);
	const linesRes = new Resource<LineResponse[], number>((deptId, signal) =>
		authApi.getPublicLines(deptId, signal)
	);

	let departments = $derived(departmentsRes.data ?? []);
	let canLoadMaster = $derived(departmentsRes.error === null);
	let availableLines = $derived(linesRes.data ?? []);
	let loadingLines = $derived(linesRes.loading);
	let isAdminRole = $derived(role === 'Admin');
	let isLeaderProduction = $derived(role === 'LeaderProduction');

	onMount(() => {
		void departmentsRes.load();
		return () => {
			departmentsRes.abort();
			linesRes.abort();
		};
	});

	$effect(() => {
		const isLp = isLeaderProduction;
		const dept = departmentId;
		const canLoad = canLoadMaster;
		untrack(() => {
			if (isLp && dept && canLoad) {
				void linesRes.load(Number(dept));
			} else {
				linesRes.abort();
				linesRes.data = [];
				if (!isLp) lineId = '';
			}
		});
	});

	async function handleRegister(e: SubmitEvent) {
		e.preventDefault();
		errorMsg = '';
		if (!role) return;
		if (password.length < 8) {
			errorMsg = 'Password minimal 8 karakter.';
			return;
		}
		submitting = true;
		try {
			await authApi.register({
				name,
				userName,
				phone,
				departmentId: isAdminRole && !departmentId ? null : Number(departmentId),
				role,
				lineId: isLeaderProduction && lineId ? Number(lineId) : null,
				password
			});
			await Swal.fire({
				icon: 'success',
				title: 'Pendaftaran Berhasil!',
				text: 'Akun Anda menunggu verifikasi dari SuperAdmin sebelum dapat login.'
			});
			await goto('/login');
		} catch (err) {
			errorMsg = (err as Error).message;
		} finally {
			submitting = false;
		}
	}
</script>

<div class="position-fixed top-0 end-0 m-3 z-3">
	<ThemeToggle theme={themeState.mode} onchange={(m) => themeState.set(m)} />
</div>

<div class="min-vh-100 row g-0 bg-body">
	<AuthBrandPanel colClass="col-lg-5" footerText="Sistem internal terverifikasi">
		<div style="max-width: 380px;">
			<h2 class="auth-headline">Alur aktivasi akun</h2>
			<div class="d-flex flex-column gap-3 mt-4">
				<div class="auth-step">
					<span class="auth-step-num">1</span>
					<div>
						<div class="fw-medium">Lengkapi profil & unit kerja</div>
						<div class="text-white-50">
							Pilih departemen, peran, dan lini produksi (Leader Production).
						</div>
					</div>
				</div>
				<div class="auth-step">
					<span class="auth-step-num">2</span>
					<div>
						<div class="fw-medium">Verifikasi Administrator</div>
						<div class="text-white-50">Akun diaktifkan setelah diverifikasi oleh SuperAdmin.</div>
					</div>
				</div>
				<div class="auth-step">
					<span class="auth-step-num">3</span>
					<div>
						<div class="fw-medium">Mulai operasional</div>
						<div class="text-white-50">Masuk sesuai kewenangan divisi Anda.</div>
					</div>
				</div>
			</div>
		</div>
	</AuthBrandPanel>

	<div class="col-12 col-lg-7 d-flex align-items-center justify-content-center p-4 p-md-5 bg-body">
		<div style="max-width: 560px; width: 100%;">
		<div class="d-lg-none d-flex align-items-center gap-2 mb-4">
			<div class="app-logo"><i class="fas fa-microchip"></i></div>
			<span class="fw-semibold">BreakDownMachine</span>
		</div>

			<h1 class="auth-title">Sign Up</h1>

			{#if errorMsg}
				<div class="alert alert-danger py-2" role="alert">{errorMsg}</div>
			{/if}

			<form onsubmit={handleRegister}>
				<div class="row g-3">
					<div class="col-md-6">
						<label for="regName" class="form-label">Nama Lengkap</label>
						<input id="regName" type="text" class="form-control" bind:value={name} required />
					</div>
					<div class="col-md-6">
						<label for="regUserName" class="form-label">Username</label>
						<input
							id="regUserName"
							type="text"
							class="form-control"
							placeholder="Contoh: budi.santoso"
							bind:value={userName}
							required
						/>
					</div>

					<div class="col-md-6">
						<label for="regPhone" class="form-label">Nomor Telepon</label>
						<input
							id="regPhone"
							type="text"
							class="form-control"
							placeholder="0812..."
							bind:value={phone}
							required
						/>
					</div>

					<div class="col-md-6">
						<label for="regRole" class="form-label">Peran</label>
						<select id="regRole" class="form-select" bind:value={role} required>
							<option value="">Pilih peran</option>
							{#each ROLES as r (r)}
								<option value={r}>{formatRoleLabel(r)}</option>
							{/each}
						</select>
					</div>

					{#if !isAdminRole}
						<div class="col-md-6">
							<label for="regDept" class="form-label">Unit Bisnis / Departemen</label>
							{#if canLoadMaster && departments.length > 0}
								<select
									id="regDept"
									class="form-select"
									bind:value={departmentId}
									onchange={() => (lineId = '')}
									required
								>
									<option value="">Pilih departemen</option>
									{#each departments as dept (dept.id)}
										<option value={String(dept.id)}>{dept.name}</option>
									{/each}
								</select>
							{:else}
								<input
									id="regDept"
									type="number"
									min="1"
									class="form-control"
									placeholder="Masukkan ID Departemen (mis. 1)"
									bind:value={departmentId}
									required
								/>
							{/if}
						</div>
					{/if}

					{#if isLeaderProduction}
						<div class="col-md-6">
							<label for="regLine" class="form-label">Lini Produksi</label>
							{#if canLoadMaster && availableLines.length > 0}
								<select
									id="regLine"
									class="form-select"
									bind:value={lineId}
									disabled={!departmentId || loadingLines}
									required
								>
									<option value="">
										{loadingLines
											? 'Memuat...'
											: !departmentId
												? 'Pilih departemen dahulu'
												: 'Pilih lini produksi'}
									</option>
									{#each availableLines as pl (pl.id)}
										<option value={String(pl.id)}>{pl.name}</option>
									{/each}
								</select>
							{:else}
								<input
									id="regLine"
									type="number"
									min="1"
									class="form-control"
									placeholder="Masukkan ID Lini Produksi (mis. 1)"
									bind:value={lineId}
									required
								/>
							{/if}
						</div>
					{/if}

					<div class="col-12">
						<label for="regPass" class="form-label">Password</label>
						<div class="input-group">
							<input
								id="regPass"
								type={showPassword ? 'text' : 'password'}
								class="form-control"
								placeholder="Min. 8 karakter (huruf besar, kecil & angka)"
								bind:value={password}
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
				</div>

				<button type="submit" class="btn btn-primary w-100 mt-4" disabled={submitting}>
					{submitting ? 'Mendaftarkan...' : 'Daftar Sekarang'}
				</button>
			</form>

			<div class="text-center text-body-secondary mt-4">
				Sudah punya akun?
				<a href="/login" class="btn btn-link btn-sm p-0">Sign In</a>
			</div>
		</div>
	</div>
</div>