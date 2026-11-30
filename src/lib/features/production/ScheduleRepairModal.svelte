<script lang="ts">
	import type { DamageReportResponse } from '$lib/types/operations';
	import { localDateString } from '$lib/utils/date';

	interface Props {
		report: DamageReportResponse;
		submitting: boolean;
		onsubmit: (scheduleDate: string, description: string) => Promise<void> | void;
		onclose: () => void;
	}

	let { report, submitting, onsubmit, onclose }: Props = $props();

	const todayStr = localDateString();
	let scheduleDate = $state(todayStr);
	let scheduleDesc = $state('');

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		await onsubmit(scheduleDate, scheduleDesc);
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
					<h2 class="modal-title">Jadwalkan Perbaikan: {report.machineName}</h2>
					<button
						type="button"
						class="btn-close"
						onclick={onclose}
						disabled={submitting}
						aria-label="Tutup"
					></button>
				</div>
				<div class="modal-body">
					<div class="mb-3">
						<label for="schedDate" class="form-label">Tanggal Perbaikan</label>
						<input
							id="schedDate"
							type="date"
							class="form-control"
							min={todayStr}
							bind:value={scheduleDate}
							required
						/>
					</div>
					<div>
						<label for="schedDesc" class="form-label">Deskripsi Perbaikan</label>
						<textarea
							id="schedDesc"
							class="form-control"
							rows="4"
							minlength="5"
							maxlength="1000"
							placeholder="Detail perbaikan yang akan dilakukan (minimal 5 karakter)..."
							bind:value={scheduleDesc}
							required
						></textarea>
					</div>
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
					<button type="submit" class="btn btn-primary" disabled={submitting}>
						<i class="fas fa-save"></i>{submitting ? 'Menyimpan...' : 'Simpan Jadwal'}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>