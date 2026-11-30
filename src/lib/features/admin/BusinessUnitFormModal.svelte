<script lang="ts">
	import { untrack } from 'svelte';
	import type { DepartmentResponse } from '$lib/types/master';

	interface Props {
		unit: DepartmentResponse;
		updating: boolean;
		onsubmit: (name: string) => Promise<void> | void;
		onclose: () => void;
	}

	let { unit, updating, onsubmit, onclose }: Props = $props();
	let editName = $state(untrack(() => unit.name));

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!editName.trim()) return;
		await onsubmit(editName.trim());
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
					<h2 class="modal-title">Edit Unit Bisnis</h2>
					<button
						type="button"
						class="btn-close"
						onclick={onclose}
						disabled={updating}
						aria-label="Tutup"
					></button>
				</div>
				<div class="modal-body">
					<label for="editBuName" class="form-label">Nama Unit Bisnis</label>
					<input
						id="editBuName"
						type="text"
						class="form-control"
						minlength="2"
						maxlength="100"
						bind:value={editName}
						disabled={updating}
						required
					/>
				</div>
				<div class="modal-footer">
					<button
						type="button"
						class="btn btn-outline-secondary"
						onclick={onclose}
						disabled={updating}
					>
						Batal
					</button>
					<button type="submit" class="btn btn-primary" disabled={updating}>
						<i class="fas fa-save"></i>{updating ? 'Menyimpan...' : 'Simpan Perubahan'}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>