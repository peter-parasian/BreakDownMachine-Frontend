<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Swal from 'sweetalert2';
	import { masterApi } from '$lib/api/masterApi';
	import { operationsApi } from '$lib/api/operationsApi';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import { notificationState } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type { MachineResponse } from '$lib/types/master';

	const machineResource = new Resource<MachineResponse[], void>((_, signal) =>
		masterApi.getAllMachines({ status: 'Operasional' }, signal)
	);

	let machineId = $state('');
	let description = $state('');
	let submitting = $state(false);

	let operationalMachines = $derived(machineResource.data ?? []);
	let loadingMachines = $derived(machineResource.loading && machineResource.data === null);

	$effect(() => {
		const list = operationalMachines;
		if (machineId && list.length > 0 && !list.some((m) => String(m.id) === String(machineId))) {
			machineId = '';
		}
	});

	onMount(() => {
		void machineResource.load();
		const unsub = subscribeTableSync(
			(silent = true) => machineResource.load(undefined, { silent }),
			{ isPaused: () => submitting }
		);
		return () => {
			unsub();
			machineResource.abort();
		};
	});

	let seenNotifTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenNotifTick) return;
		seenNotifTick = tick;
		if (!submitting) {
			untrack(() => void machineResource.load(undefined, { silent: true }));
		}
	});

	$effect(() => {
		const err = machineResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Mesin', text: err }));
		}
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		submitting = true;
		try {
			await operationsApi.createDamageReport(machineId, description);
			machineId = '';
			description = '';
			await machineResource.load(undefined, { silent: true });
			void Swal.fire({
				icon: 'success',
				title: 'Laporan Terkirim!',
				text: 'Laporan kerusakan berhasil dikirim ke Manager Production untuk penjadwalan.'
			});
		} catch (err) {
			void Swal.fire({ icon: 'error', title: 'Gagal', text: (err as Error).message });
		} finally {
			submitting = false;
		}
	}
</script>

<PageHeader title="Lapor Kerusakan" />

<div class="row g-3">
	<div class="col-lg-8">
		<div class="card">
			<div class="card-body">
				<form onsubmit={handleSubmit}>
					<div class="mb-3">
						<label for="repMachine" class="form-label">Mesin (operasional)</label>
						<select
							id="repMachine"
							class="form-select"
							bind:value={machineId}
							disabled={loadingMachines}
							required
						>
							<option value="">{loadingMachines ? 'Memuat daftar mesin...' : 'Pilih mesin'}</option>
							{#each operationalMachines as m (m.id)}
								{@const lineLabel = (m.assignments || []).map((a) => a.lineName).join(', ')}
								<option value={String(m.id)}>{m.name}{lineLabel ? ` (${lineLabel})` : ''}</option>
							{/each}
						</select>
					</div>

					<div class="mb-3">
						<label for="repDesc" class="form-label">Deskripsi Kerusakan</label>
						<textarea
							id="repDesc"
							class="form-control"
							rows="5"
							minlength="5"
							maxlength="1000"
							placeholder="Jelaskan detail kerusakan yang terjadi (minimal 5 karakter)..."
							bind:value={description}
							required
						></textarea>
					</div>

					<div class="d-flex justify-content-end">
						<button type="submit" class="btn btn-primary" disabled={submitting}>
							{submitting ? 'Mengirim...' : 'Kirim Laporan'}
						</button>
					</div>
				</form>
			</div>
		</div>
	</div>

	<div class="col-lg-4">
		<div class="card">
			<div class="card-body">
				<h2 class="app-card-title text-warning-emphasis mb-3">
					<i class="fas fa-exclamation-triangle"></i>Prosedur Keselamatan
				</h2>
				<ul class="ps-3 mb-0 d-flex flex-column gap-2 text-body-secondary">
					<li>
						Tekan tombol <strong class="text-body">Emergency Stop (ON)</strong> pada mesin sebelum melapor.
					</li>
					<li>Catat kode error pada panel HMI jika tersedia.</li>
					<li>
						Laporan diteruskan ke <strong class="text-body">Manager Production</strong> untuk penjadwalan.
					</li>
				</ul>
			</div>
		</div>
	</div>
</div>