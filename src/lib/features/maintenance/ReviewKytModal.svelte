<script lang="ts">
	import type { KytReportResponse } from '$lib/types/operations';
	import { DANGEROUS_OPTIONS } from '$lib/utils/constants';

	export interface KytReviewViewItem extends KytReportResponse {
		lineName: string;
		damageDescription: string;
		reporterName: string;
		technicianNames: string[];
	}

	interface Props {
		kyt: KytReviewViewItem;
		submitting: boolean;
		onapprove: (kytId: number) => Promise<void> | void;
		onreject: (kyt: KytReviewViewItem) => void;
		onclose: () => void;
	}

	let { kyt, submitting, onapprove, onreject, onclose }: Props = $props();

	const STAGES = [
		{ key: 'prepare', label: '1. Persiapan' },
		{ key: 'main', label: '2. Pelaksanaan' },
		{ key: 'confirm', label: '3. Konfirmasi' }
	] as const;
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
				<h2 class="modal-title">Review KYT: {kyt.machineName}</h2>
				<button type="button" class="btn-close" onclick={onclose} aria-label="Tutup"></button>
			</div>

			<div class="modal-body">
				<section class="app-section">
					<dl class="app-kv">
						<div><dt>Mesin</dt><dd>{kyt.machineName}</dd></div>
						<div><dt>Lini Produksi</dt><dd>{kyt.lineName}</dd></div>
						<div><dt>Pelapor</dt><dd>{kyt.reporterName}</dd></div>
						<div><dt>Pengisi KYT</dt><dd>{kyt.createdByName}</dd></div>
						<div class="full"><dt>Deskripsi Kerusakan</dt><dd>{kyt.damageDescription}</dd></div>
					</dl>
				</section>

				<section class="app-section">
					<h3 class="app-section-title">Teknisi</h3>
					{#if kyt.technicianNames.length === 0}
						<div class="cell-sub">Tidak ada teknisi tercatat.</div>
					{:else}
						<div class="d-flex flex-wrap gap-2">
							{#each kyt.technicianNames as tName (tName)}
								<span class="app-tag app-tag-primary">{tName}</span>
							{/each}
						</div>
					{/if}
				</section>

				<section class="app-section">
					<dl class="app-kv">
						<div><dt>Analisis Masalah</dt><dd>{kyt.analysis}</dd></div>
						<div><dt>Tindakan Perbaikan</dt><dd>{kyt.action}</dd></div>
					</dl>
				</section>

				<section class="app-section">
					<h3 class="app-section-title">Potensi Bahaya</h3>
					<div class="row g-2">
						{#each DANGEROUS_OPTIONS as opt (opt.value)}
							{@const isChecked = (kyt.dangerousMode & opt.value) !== 0}
							<div class="col-sm-6 col-md-4 col-lg-3">
								<div class={['check-chip is-readonly', isChecked && 'is-checked']}>
									<input type="checkbox" class="form-check-input mt-0" checked={isChecked} disabled />
									<span>{opt.label}</span>
								</div>
							</div>
						{/each}
					</div>
				</section>

				{#each STAGES as s (s.key)}
					<section class="app-section">
						<h3 class="app-section-title">{s.label}</h3>
						<dl class="app-kv app-kv-3">
							<div><dt>Proses</dt><dd>{kyt[`${s.key}Process`]}</dd></div>
							<div><dt>Prediksi Bahaya</dt><dd>{kyt[`${s.key}Prediction`]}</dd></div>
							<div><dt>Tindakan Pengendalian</dt><dd>{kyt[`${s.key}Control`]}</dd></div>
						</dl>
					</section>
				{/each}
			</div>

			<div class="modal-footer">
				<button
					type="button"
					class="btn btn-outline-danger"
					disabled={submitting}
					onclick={() => onreject(kyt)}
				>
					<i class="fas fa-times"></i>Tolak
				</button>
				<button
					type="button"
					class="btn btn-primary"
					disabled={submitting}
					onclick={() => onapprove(kyt.kytId)}
				>
					<i class="fas fa-check-circle"></i>{submitting ? 'Memproses...' : 'Setuju'}
				</button>
			</div>
		</div>
	</div>
</div>