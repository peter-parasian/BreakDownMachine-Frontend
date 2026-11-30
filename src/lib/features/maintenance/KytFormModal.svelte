<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Swal from 'sweetalert2';
	import { authApi } from '$lib/api/authApi';
	import { operationsApi } from '$lib/api/operationsApi';
	import { auth } from '$lib/state/auth.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import type { TechnicianResponse } from '$lib/types/auth';
	import type { RepairScheduleResponse } from '$lib/types/operations';
	import { DANGEROUS_OPTIONS } from '$lib/utils/constants';

	export interface ScheduleViewItem extends RepairScheduleResponse {
		damageDescription: string;
		reporterName: string;
	}

	interface Props {
		item: ScheduleViewItem;
		submitting: boolean;
		onsubmitted: () => Promise<void> | void;
		onclose: () => void;
	}

	let { item, submitting = $bindable(false), onsubmitted, onclose }: Props = $props();

	const STAGES = [
		{ key: 'prepare', label: '1. Persiapan' },
		{ key: 'main', label: '2. Pelaksanaan' },
		{ key: 'confirm', label: '3. Konfirmasi' }
	] as const;

	const techResource = new Resource<TechnicianResponse[], number | null>(async (deptId, signal) => {
		const list = await authApi.getAllTechnicians(
			deptId ? { departmentId: Number(deptId) } : {},
			signal
		);
		return deptId ? list.filter((t) => t.departmentId === Number(deptId)) : list;
	});

	let selectedTechnicianId = $state('');
	let assignedTechnicianIds = $state<number[]>([]);
	let analysis = $state('');
	let action = $state('');
	let selectedDangers = $state<number[]>([]);
	let stages = $state({
		prepare: { process: '', prediction: '', control: '' },
		main: { process: '', prediction: '', control: '' },
		confirm: { process: '', prediction: '', control: '' }
	});

	let departmentTechnicians = $derived(techResource.data ?? []);
	let loadingTechnicians = $derived(techResource.loading);
	let dangerousSum = $derived(selectedDangers.reduce((acc, v) => acc + Number(v), 0));
	let availableTechnicians = $derived(
		departmentTechnicians.filter((t) => !assignedTechnicianIds.includes(t.id))
	);
	let selectedTechnicians = $derived(
		assignedTechnicianIds
			.map((id) => departmentTechnicians.find((t) => t.id === id))
			.filter((t): t is TechnicianResponse => Boolean(t))
	);

	onMount(() => {
		void techResource.load(item.departmentId ?? auth.user?.departmentId ?? null);
		return () => techResource.abort();
	});

	$effect(() => {
		const err = techResource.error;
		if (err) {
			untrack(() => void Swal.fire({ icon: 'error', title: 'Gagal Memuat Teknisi', text: err }));
		}
	});

	function addTechnician() {
		const id = Number(selectedTechnicianId);
		if (!id || assignedTechnicianIds.includes(id)) return;
		assignedTechnicianIds = [...assignedTechnicianIds, id];
		selectedTechnicianId = '';
	}

	function removeTechnician(id: number) {
		assignedTechnicianIds = assignedTechnicianIds.filter((tid) => tid !== id);
	}

	function toggleDanger(val: number) {
		selectedDangers = selectedDangers.includes(val)
			? selectedDangers.filter((v) => v !== val)
			: [...selectedDangers, val];
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		const pendingTechId = Number(selectedTechnicianId);
		const finalTechnicianIds =
			pendingTechId && !assignedTechnicianIds.includes(pendingTechId)
				? [...assignedTechnicianIds, pendingTechId]
				: assignedTechnicianIds;

		if (finalTechnicianIds.length === 0) {
			void Swal.fire({
				icon: 'warning',
				title: 'Validasi',
				text: 'Minimal satu teknisi wajib dipilih.'
			});
			return;
		}

		submitting = true;
		try {
			await operationsApi.createKytReport({
				scheduleId: item.scheduleId,
				dangerousMode: dangerousSum,
				prepareProcess: stages.prepare.process,
				preparePrediction: stages.prepare.prediction,
				prepareControl: stages.prepare.control,
				mainProcess: stages.main.process,
				mainPrediction: stages.main.prediction,
				mainControl: stages.main.control,
				confirmProcess: stages.confirm.process,
				confirmPrediction: stages.confirm.prediction,
				confirmControl: stages.confirm.control,
				analysis,
				description: item.description,
				action,
				technicianIds: finalTechnicianIds
			});
			await onsubmitted();
		} catch (err) {
			void Swal.fire({
				icon: 'error',
				title: 'Gagal Menyimpan KYT',
				text: (err as Error).message
			});
		} finally {
			submitting = false;
		}
	}
</script>

<div
	class="modal fade show d-block bg-dark bg-opacity-50"
	tabindex="-1"
	role="dialog"
	aria-modal="true"
>
	<div class="modal-dialog modal-xl modal-dialog-scrollable">
		<div class="modal-content">
			<div class="modal-header">
				<h2 class="modal-title">Form KYT: {item.machineName}</h2>
				<button
					type="button"
					class="btn-close"
					onclick={onclose}
					disabled={submitting}
					aria-label="Tutup"
				></button>
			</div>

			<div class="modal-body">
				<form id="kytForm" onsubmit={handleSubmit}>
					<section class="app-section">
						<dl class="app-kv">
							<div><dt>Mesin</dt><dd>{item.machineName}</dd></div>
							<div><dt>Lini Produksi</dt><dd>{item.lineName}</dd></div>
							<div><dt>Pelapor</dt><dd>{item.reporterName}</dd></div>
							<div><dt>Pengisi KYT</dt><dd>{auth.user?.name}</dd></div>
							<div class="full"><dt>Deskripsi Kerusakan</dt><dd>{item.damageDescription}</dd></div>
						</dl>
					</section>

					<section class="app-section">
						<h3 class="app-section-title">
							<span>Teknisi</span>
							{#if item.departmentName || auth.user?.departmentName}
								<span class="app-tag">{item.departmentName || auth.user?.departmentName}</span>
							{/if}
						</h3>
						<div class="input-group mb-2">
							<select
								id="kytTechnicianSelect"
								class="form-select"
								aria-label="Pilih teknisi"
								bind:value={selectedTechnicianId}
								disabled={submitting || loadingTechnicians || availableTechnicians.length === 0}
							>
								<option value="">
									{#if loadingTechnicians}
										Memuat daftar teknisi...
									{:else if departmentTechnicians.length === 0}
										Tidak ada teknisi pada departemen ini
									{:else if availableTechnicians.length === 0}
										Semua teknisi departemen sudah dipilih
									{:else}
										Pilih teknisi...
									{/if}
								</option>
								{#each availableTechnicians as tech (tech.id)}
									<option value={String(tech.id)}>
										{tech.name}{tech.departmentName ? ` (${tech.departmentName})` : ''}
									</option>
								{/each}
							</select>
							<button
								type="button"
								class="btn btn-outline-primary"
								onclick={addTechnician}
								disabled={submitting || loadingTechnicians || !selectedTechnicianId}
							>
								<i class="fas fa-plus"></i>Tambah
							</button>
						</div>

						{#if selectedTechnicians.length === 0}
							<div class="cell-sub">Belum ada teknisi dipilih.</div>
						{:else}
							<div class="d-flex flex-wrap gap-2">
								{#each selectedTechnicians as tech (tech.id)}
									<span class="app-tag app-tag-primary">
										{tech.name}
										<button
											type="button"
											onclick={() => removeTechnician(tech.id)}
											disabled={submitting}
											aria-label="Hapus {tech.name}"
										>
											<i class="fas fa-times"></i>
										</button>
									</span>
								{/each}
							</div>
						{/if}
					</section>

					<section class="app-section">
						<div class="row g-3">
							<div class="col-md-6">
								<label for="kytAnalysis" class="form-label">Analisis Masalah</label>
								<textarea
									id="kytAnalysis"
									class="form-control"
									rows="3"
									minlength="2"
									maxlength="1000"
									bind:value={analysis}
									required
								></textarea>
							</div>
							<div class="col-md-6">
								<label for="kytAction" class="form-label">Tindakan Perbaikan</label>
								<textarea
									id="kytAction"
									class="form-control"
									rows="3"
									minlength="2"
									maxlength="1000"
									bind:value={action}
									required
								></textarea>
							</div>
						</div>
					</section>

					<section class="app-section">
						<h3 class="app-section-title"><span>Potensi Bahaya</span></h3>
						<div class="row g-2">
							{#each DANGEROUS_OPTIONS as opt (opt.value)}
								<div class="col-sm-6 col-md-4 col-lg-3">
									<label
										for="danger-{opt.value}"
										class={['check-chip', selectedDangers.includes(opt.value) && 'is-checked']}
									>
										<input
											class="form-check-input mt-0"
											type="checkbox"
											id="danger-{opt.value}"
											checked={selectedDangers.includes(opt.value)}
											onchange={() => toggleDanger(opt.value)}
										/>
										<span>{opt.label}</span>
									</label>
								</div>
							{/each}
						</div>
					</section>

					{#each STAGES as s (s.key)}
						<section class="app-section">
							<h3 class="app-section-title">{s.label}</h3>
							<div class="row g-3">
								<div class="col-md-4">
									<label for="kyt-{s.key}-process" class="form-label">Proses</label>
									<textarea
										id="kyt-{s.key}-process"
										class="form-control"
										rows="2"
										minlength="2"
										maxlength="1000"
										bind:value={stages[s.key].process}
										required
									></textarea>
								</div>
								<div class="col-md-4">
									<label for="kyt-{s.key}-prediction" class="form-label">Prediksi Bahaya</label>
									<textarea
										id="kyt-{s.key}-prediction"
										class="form-control"
										rows="2"
										minlength="2"
										maxlength="1000"
										bind:value={stages[s.key].prediction}
										required
									></textarea>
								</div>
								<div class="col-md-4">
									<label for="kyt-{s.key}-control" class="form-label">
										Tindakan Pengendalian
									</label>
									<textarea
										id="kyt-{s.key}-control"
										class="form-control"
										rows="2"
										minlength="2"
										maxlength="1000"
										bind:value={stages[s.key].control}
										required
									></textarea>
								</div>
							</div>
						</section>
					{/each}
				</form>
			</div>

			<div class="modal-footer">
				<button
					type="button"
					class="btn btn-outline-secondary"
					onclick={onclose}
					disabled={submitting}
				>
					Batal
				</button>
				<button type="submit" form="kytForm" class="btn btn-primary" disabled={submitting}>
					{submitting ? 'Menyimpan...' : 'Kirim Laporan'}
				</button>
			</div>
		</div>
	</div>
</div>