<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ApiError } from '$lib/api/client';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import AuthBrandPanel from '$lib/features/auth/AuthBrandPanel.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import { themeState } from '$lib/state/theme.svelte';
	import { isSafeInternalPath } from '$lib/utils/queryParams';

	let userName = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let loading = $state(false);
	let errorMessage = $state('');
	let errorKind = $state<'error' | 'pending'>('error');

	let returnUrl = $derived.by(() => {
		const raw = page.url.searchParams.get('returnUrl');
		return isSafeInternalPath(raw) ? raw : '/';
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (loading) return;
		errorMessage = '';
		errorKind = 'error';

		if (!userName.trim() || !password) {
			errorMessage = 'Username dan password wajib diisi.';
			return;
		}

		loading = true;
		try {
			await auth.login(userName, password);
			await goto(returnUrl);
		} catch (err) {
			if (err instanceof ApiError && err.status === 403) {
				errorKind = 'pending';
			}
			errorMessage = (err as Error).message || 'Terjadi kesalahan saat login.';
		} finally {
			loading = false;
		}
	}
</script>

<div class="position-fixed top-0 end-0 m-3 z-3">
	<ThemeToggle theme={themeState.mode} onchange={(m) => themeState.set(m)} />
</div>

<div class="min-vh-100 row g-0 bg-body">
	<AuthBrandPanel
		colClass="col-lg-6"
		footerText="© {new Date().getFullYear()} BreakDownMachine Team"
	>
		<div style="max-width: 440px;">
			<h1 class="auth-headline">Kendalikan reliabilitas mesin lini produksi secara real-time.</h1>
			<p class="text-white-50 mb-4">Dari pelaporan kerusakan hingga evaluasi keselamatan KYT.</p>
			<ul class="list-unstyled d-flex flex-column gap-2 mb-0">
				<li class="d-flex align-items-center gap-2">
					<i class="fas fa-check text-info"></i>Pelacakan MTTR & status mesin
				</li>
				<li class="d-flex align-items-center gap-2">
					<i class="fas fa-check text-info"></i>Standar keselamatan KYT digital
				</li>
			</ul>
		</div>
	</AuthBrandPanel>

	<div class="col-12 col-lg-6 d-flex align-items-center justify-content-center p-4 p-md-5 bg-body">
		<div style="max-width: 400px; width: 100%;">
			<div class="d-lg-none d-flex align-items-center gap-2 mb-4">
				<div class="app-logo"><i class="fas fa-microchip"></i></div>
				<span class="fw-semibold">BreakDownMachine</span>
			</div>

			<h1 class="auth-title">Sign In</h1>

			{#if errorMessage}
				<div
					class={[
						'alert d-flex align-items-start gap-2 py-2',
						errorKind === 'pending' ? 'alert-warning' : 'alert-danger'
					]}
					role="alert"
				>
					<i
						class={[
							'fas mt-1',
							errorKind === 'pending' ? 'fa-user-clock' : 'fa-exclamation-triangle'
						]}
					></i>
					<div>{errorMessage}</div>
				</div>
			{/if}

			<form onsubmit={handleSubmit}>
				<div class="mb-3">
					<label for="userName" class="form-label">Username</label>
					<input
						type="text"
						id="userName"
						class="form-control"
						placeholder="Masukkan username"
						bind:value={userName}
						autocomplete="username"
						autocapitalize="none"
						spellcheck="false"
						maxlength="50"
						required
					/>
				</div>

				<div class="mb-4">
					<label for="password" class="form-label">Password</label>
					<div class="input-group">
						<input
							type={showPassword ? 'text' : 'password'}
							id="password"
							class="form-control"
							placeholder="Masukkan password"
							bind:value={password}
							autocomplete="current-password"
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
					</div>
				</div>

				<button type="submit" class="btn btn-primary w-100" disabled={loading}>
					{#if loading}
						<span class="spinner-border spinner-border-sm me-2"></span>Memproses...
					{:else}
						Sign In
					{/if}
				</button>
			</form>

			<div class="text-center text-body-secondary mt-4">
				Belum punya akun?
				<a href="/register" class="btn btn-link btn-sm p-0">Sign Up</a>
			</div>
		</div>
	</div>
</div>