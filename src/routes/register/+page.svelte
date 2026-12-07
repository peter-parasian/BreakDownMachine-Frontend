<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import Swal from 'sweetalert2';
	import { authApi } from '$lib/api/authApi';
	import { ApiError } from '$lib/api/client';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import AuthBrandPanel from '$lib/features/auth/AuthBrandPanel.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { themeState } from '$lib/state/theme.svelte';
	import type { SelfRegistrableRole } from '$lib/types/auth';
	import type { DepartmentResponse, LineResponse } from '$lib/types/master';
	import { formatRoleLabel, SELF_REGISTRABLE_ROLES } from '$lib/utils/constants';
	import {
		mapServerFieldErrors,
		normalizePhone,
		validateRegisterForm,
		type RegisterFieldErrors
	} from '$lib/utils/validation';

	let name = $state('');
	let userName = $state('');
	let phone = $state('');
	let departmentId = $state('');
	let role = $state<SelfRegistrableRole | ''>('');
	let lineId = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let submitting = $state(false);
	let errorMsg = $state('');
	let fieldErrors = $state<RegisterFieldErrors>({});

	const departmentsRes = new Resource<DepartmentResponse[], void>((_, signal) =>
		authApi.getPublicDepartments(signal)
	);
	const linesRes = new Resource<LineResponse[], number>((deptId, signal) =>
		authApi.getPublicLines(deptId, signal)
	);

	let departments = $derived(departmentsRes.data ?? []);
	let availableLines = $derived(linesRes.data ?? []);
	let loadingLines = $derived(linesRes.loading);
	// Dropdown dipakai selama master data berhasil dimuat; input ID manual hanya sebagai cadangan
	let useDeptSelect = $derived(departmentsRes.error === null && departments.length > 0);
	let useLineSelect = $derived(useDeptSelect && linesRes.error === null);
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
		const canLoad = useDeptSelect;
		untrack(() => {
			linesRes.data = [];
			if (isLp && dept && canLoad) {
				void linesRes.load(Number(dept));
			} else {
				linesRes.abort();
			}
			if (!isLp) lineId = '';
		});
	});

	function toPositiveInt(value: string): number | null {
		const n = Number(value);
		return Number.isInteger(n) && n > 0 ? n : null;
	}

	function clearError(field: keyof RegisterFieldErrors) {
		if (fieldErrors[field]) fieldErrors = { ...fieldErrors, [field]: undefined };
	}

	async function handleRegister(e: SubmitEvent) {
		e.preventDefault();
		if (submitting) return;
		errorMsg = '';
		fieldErrors = {};

		if (!role) {
			fieldErrors = { role: 'Role wajib dipilih.' };
			return;
		}

		const payload = {
			name: name.trim(),
			userName: userName.trim().toLowerCase(),
			phone: normalizePhone(phone),
			password,
			role,
			departmentId: isAdminRole ? null : toPositiveInt(departmentId),
			lineId: isLeaderProduction ? toPositiveInt(lineId) : null
		};

		const clientErrors = validateRegisterForm(payload);
		if (Object.keys(clientErrors).length > 0) {
			fieldErrors = clientErrors;
			errorMsg = 'Periksa kembali isian formulir Anda.';
			return;
		}

		submitting = true;
		try {
			await authApi.register(payload);
			await Swal.fire({
				icon: 'success',
				title: 'Pendaftaran Berhasil!',
				text: 'Akun Anda menunggu verifikasi (ACC) dari SuperAdmin sebelum dapat login.'
			});
			await goto('/login');
		} catch (err) {
			const serverFieldErrors =
				err instanceof ApiError ? mapServerFieldErrors(err.errors) : {};
			if (Object.keys(serverFieldErrors).length > 0) {
				fieldErrors = serverFieldErrors;
				errorMsg = 'Periksa kembali isian formulir Anda.';
			} else {
				// Contoh: 409 username sudah dipakai, 404 departemen/lini tidak ditemukan
				errorMsg = (err as Error).message;
			}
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
						<div class="text-white-50">Akun diaktifkan setelah di-ACC oleh SuperAdmin.</div>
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

			<form onsubmit={handleRegister} novalidate>
				<div class="row g-3">
					<div class="col-md-6">
						<label for="regName" class="form-label">Nama Lengkap</label>
						<input
							id="regName"
							type="text"
							class={['form-control', fieldErrors.name && 'is-invalid']}
							bind:value={name}
							oninput={() => clearError('name')}
							autocomplete="name"
							maxlength="100"
							required
						/>
						{#if fieldErrors.name}<div class="invalid-feedback">{fieldErrors.name}</div>{/if}
					</div>

					<div class="col-md-6">
						<label for="regUserName" class="form-label">Username</label>
						<input
							id="regUserName"
							type="text"
							class={['form-control', fieldErrors.userName && 'is-invalid']}
							placeholder="Contoh: budi.santoso"
							bind:value={userName}
							oninput={() => clearError('userName')}
							autocomplete="username"
							autocapitalize="none"
							spellcheck="false"
							maxlength="50"
							required
						/>
						{#if fieldErrors.userName}
							<div class="invalid-feedback">{fieldErrors.userName}</div>
						{:else}
							<div class="form-text">4–50 karakter: huruf, angka, titik, _ atau -</div>
						{/if}
					</div>

					<div class="col-md-6">
						<label for="regPhone" class="form-label">Nomor Telepon</label>
						<input
							id="regPhone"
							type="tel"
							inputmode="tel"
							class={['form-control', fieldErrors.phone && 'is-invalid']}
							placeholder="0812..."
							bind:value={phone}
							oninput={() => clearError('phone')}
							autocomplete="tel"
							maxlength="25"
							required
						/>
						{#if fieldErrors.phone}<div class="invalid-feedback">{fieldErrors.phone}</div>{/if}
					</div>

					<div class="col-md-6">
						<label for="regRole" class="form-label">Peran</label>
						<select
							id="regRole"
							class={['form-select', fieldErrors.role && 'is-invalid']}
							bind:value={role}
							onchange={() => clearError('role')}
							required
						>
							<option value="">Pilih peran</option>
							{#each SELF_REGISTRABLE_ROLES as r (r)}
								<option value={r}>{formatRoleLabel(r)}</option>
							{/each}
						</select>
						{#if fieldErrors.role}<div class="invalid-feedback">{fieldErrors.role}</div>{/if}
					</div>

					{#if !isAdminRole}
						<div class="col-md-6">
							<label for="regDept" class="form-label">Unit Bisnis / Departemen</label>
							{#if useDeptSelect}
								<select
									id="regDept"
									class={['form-select', fieldErrors.departmentId && 'is-invalid']}
									bind:value={departmentId}
									onchange={() => {
										lineId = '';
										clearError('departmentId');
									}}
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
									type="text"
									inputmode="numeric"
									pattern="[0-9]*"
									class={['form-control', fieldErrors.departmentId && 'is-invalid']}
									placeholder="Masukkan ID Departemen (mis. 1)"
									bind:value={departmentId}
									oninput={() => clearError('departmentId')}
									required
								/>
							{/if}
							{#if fieldErrors.departmentId}
								<div class="invalid-feedback d-block">{fieldErrors.departmentId}</div>
							{/if}
						</div>
					{/if}

					{#if isLeaderProduction}
						<div class="col-md-6">
							<label for="regLine" class="form-label">Lini Produksi</label>
							{#if useLineSelect}
								<select
									id="regLine"
									class={['form-select', fieldErrors.lineId && 'is-invalid']}
									bind:value={lineId}
									onchange={() => clearError('lineId')}
									disabled={!departmentId || loadingLines}
									required
								>
									<option value="">
										{#if loadingLines}
											Memuat...
										{:else if !departmentId}
											Pilih departemen dahulu
										{:else if availableLines.length === 0}
											Belum ada lini pada departemen ini
										{:else}
											Pilih lini produksi
										{/if}
									</option>
									{#each availableLines as pl (pl.id)}
										<option value={String(pl.id)}>{pl.name}</option>
									{/each}
								</select>
							{:else}
								<input
									id="regLine"
									type="text"
									inputmode="numeric"
									pattern="[0-9]*"
									class={['form-control', fieldErrors.lineId && 'is-invalid']}
									placeholder="Masukkan ID Lini Produksi (mis. 1)"
									bind:value={lineId}
									oninput={() => clearError('lineId')}
									required
								/>
							{/if}
							{#if fieldErrors.lineId}
								<div class="invalid-feedback d-block">{fieldErrors.lineId}</div>
							{/if}
						</div>
					{/if}

					<div class="col-12">
						<label for="regPass" class="form-label">Password</label>
						<div class="input-group has-validation">
							<input
								id="regPass"
								type={showPassword ? 'text' : 'password'}
								class={['form-control', fieldErrors.password && 'is-invalid']}
								placeholder="Min. 8 karakter (huruf besar, kecil & angka)"
								bind:value={password}
								oninput={() => clearError('password')}
								autocomplete="new-password"
								maxlength="100"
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
							{#if fieldErrors.password}
								<div class="invalid-feedback">{fieldErrors.password}</div>
							{/if}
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