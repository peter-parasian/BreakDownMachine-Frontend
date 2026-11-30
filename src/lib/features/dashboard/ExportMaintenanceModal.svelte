<script lang="ts">
	interface Props {
		exporting: boolean;
		onsubmit: (startDate: string, endDate: string) => Promise<void> | void;
		onclose: () => void;
	}

	let { exporting, onsubmit, onclose }: Props = $props();

	let startDate = $state('');
	let endDate = $state('');

	function handleStartChange(e: Event) {
		const val = (e.currentTarget as HTMLInputElement).value;
		startDate = val;
		if (val && endDate && endDate < val) {
			endDate = '';
		}
	}

	function handleEndChange(e: Event) {
		const val = (e.currentTarget as HTMLInputElement).value;
		endDate = val;
		if (val && startDate && startDate > val) {
			startDate = '';
		}
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!startDate || !endDate) return;
		await onsubmit(startDate, endDate);
	}
</script>

<div
	class="modal fade show d-block bg-dark bg-opacity-50"
	tabindex="-1"
	role="dialog"
	aria-modal="true"
>
	<div class="modal-dialog modal-dialog-centered">
		<div class="modal-content">
			<form onsubmit={handleSubmit}>
				<div class="modal-header">
					<h2 class="modal-title">Export Laporan Maintenance</h2>
					<button
						type="button"
						class="btn-close"
						onclick={onclose}
						disabled={exporting}
						aria-label="Tutup"
					></button>
				</div>

				<div class="modal-body">
					<p class="cell-sub mb-3">
						Pilih tanggal mulai dan tanggal akhir laporan yang ingin diekspor (keduanya wajib diisi).
					</p>

					<div class="row g-3">
						<div class="col-md-6">
							<label for="exportStartDate" class="form-label">Tanggal Mulai (Start)</label>
							<input
								id="exportStartDate"
								type="date"
								class="form-control"
								max={endDate || undefined}
								value={startDate}
								onchange={handleStartChange}
								disabled={exporting}
								required
							/>
						</div>

						<div class="col-md-6">
							<label for="exportEndDate" class="form-label">Tanggal Akhir (End)</label>
							<input
								id="exportEndDate"
								type="date"
								class="form-control"
								min={startDate || undefined}
								value={endDate}
								onchange={handleEndChange}
								disabled={exporting}
								required
							/>
						</div>
					</div>
				</div>

				<div class="modal-footer">
					<button
						type="button"
						class="btn btn-outline-secondary"
						onclick={onclose}
						disabled={exporting}
					>
						Batal
					</button>
					<button
						type="submit"
						class="btn btn-primary"
						disabled={exporting || !startDate || !endDate}
					>
						<i class={['fas', exporting ? 'fa-spinner fa-spin' : 'fa-download']}></i>
						{exporting ? 'Mengekspor...' : 'Download Excel'}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>