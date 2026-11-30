<script lang="ts">
	import { untrack } from 'svelte';
	import type { DepartmentResponse, LineResponse } from '$lib/types/master';

	interface Props {
		line: LineResponse;
		departments: DepartmentResponse[];
		updating: boolean;
		onsubmit: (name: string, departmentId: string) => Promise<void> | void;
		onclose: () => void;
	}

	let { line, departments, updating, onsubmit, onclose }: Props = $props();
	let editName = $state(untrack(() => line.name));
	let editDepartmentId = $state(untrack(() => String(line.departmentId)));

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!editName.trim() || !editDepartmentId) return;
		await onsubmit(editName.trim(), editDepartmentId);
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
					<h2 class="modal-title">Edit Lini Produksi</h2>
					<button
						type="button"
						class="btn-close"
						onclick={onclose}
						disabled={updating}
						aria-label="Tutup"
					></button>
				</div>
				<div class="modal-body">
					<div class="mb-3">
						<label for="editPlName" class="form-label">Nama Lini Produksi</label>
						<input
							id="editPlName"
							type="text"
							class="form-control"
							minlength="2"
							maxlength="100"
							bind:value={editName}
							disabled={updating}
							required
						/>
					</div>
					<div>
						<label for="editPlBu" class="form-label">Unit Bisnis</label>
						<select
							id="editPlBu"
							class="form-select"
							bind:value={editDepartmentId}
							disabled={updating}
							required
						>
							<option value="">Pilih unit bisnis</option>
							{#each departments as bu (bu.id)}
								<option value={String(bu.id)}>{bu.name}</option>
							{/each}
						</select>
					</div>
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