<script lang="ts">
	interface Props {
		title: string;
		subtitle: string;
		inputId: string;
		label?: string;
		placeholder: string;
		submitLabel: string;
		submitting: boolean;
		onsubmit: (reason: string) => Promise<void> | void;
		onclose: () => void;
	}

	let {
		title,
		subtitle,
		inputId,
		label = 'Alasan Penolakan',
		placeholder,
		submitLabel,
		submitting,
		onsubmit,
		onclose
	}: Props = $props();

	let reason = $state('');

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		await onsubmit(reason);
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
					<h2 class="modal-title">{title}</h2>
					<button
						type="button"
						class="btn-close"
						onclick={onclose}
						disabled={submitting}
						aria-label="Tutup"
					></button>
				</div>
				<div class="modal-body">
					<p class="cell-sub mb-3">{subtitle}</p>
					<label for={inputId} class="form-label">{label}</label>
					<textarea
						id={inputId}
						class="form-control"
						rows="4"
						minlength="3"
						maxlength="500"
						{placeholder}
						bind:value={reason}
						disabled={submitting}
						required
					></textarea>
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
					<button type="submit" class="btn btn-danger" disabled={submitting}>
						{submitting ? 'Memproses...' : submitLabel}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>