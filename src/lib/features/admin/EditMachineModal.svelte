<script lang="ts">
	import { untrack } from 'svelte';
	import Swal from 'sweetalert2';
	import type { LineResponse, MachineAssignment, MachineResponse } from '$lib/types/master';
	import { MACHINE_STATUSES } from '$lib/utils/constants';

	interface Props {
		machine: MachineResponse;
		lines: LineResponse[];
		updating: boolean;
		onsubmit: (payload: {
			name: string;
			status: string;
			assignments: MachineAssignment[];
		}) => Promise<void> | void;
		onclose: () => void;
	}

	let { machine, lines, updating, onsubmit, onclose }: Props = $props();

	let editName = $state(untrack(() => machine.name));
	let editStatus = $state(untrack(() => machine.status || 'Operasional'));
	let editLineIds = $state<number[]>(
		untrack(() => (machine.assignments || []).map((a) => a.lineId))
	);
	let editLineToAdd = $state('');

	let availableLines = $derived(lines.filter((l) => !editLineIds.includes(l.id)));

	function addEditLine() {
		const id = Number(editLineToAdd);
		if (!id || editLineIds.includes(id)) return;
		editLineIds = [...editLineIds, id];
		editLineToAdd = '';
	}

	function removeEditLine(id: number) {
		editLineIds = editLineIds.filter((lid) => lid !== id);
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!editName.trim()) return;

		const assignments = editLineIds
			.map((lid) => lines.find((l) => l.id === lid))
			.filter((l): l is LineResponse => Boolean(l))
			.map((l) => ({ departmentId: l.departmentId, lineId: l.id }));

		if (assignments.length === 0) {
			void Swal.fire({
				icon: 'warning',
				title: 'Validasi',
				text: 'Minimal satu penempatan lini produksi wajib dipilih.'
			});
			return;
		}

		await onsubmit({ name: editName.trim(), status: editStatus, assignments });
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
					<h2 class="modal-title">Edit Mesin</h2>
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
						<label for="editMName" class="form-label">Nama Mesin</label>
						<input
							id="editMName"
							type="text"
							class="form-control"
							minlength="2"
							maxlength="100"
							bind:value={editName}
							disabled={updating}
							required
						/>
					</div>

					<div class="mb-3">
						<label for="editMStatus" class="form-label">Status Mesin</label>
						<select
							id="editMStatus"
							class="form-select"
							bind:value={editStatus}
							disabled={updating}
							required
						>
							{#each MACHINE_STATUSES as st (st)}
								<option value={st}>{st}</option>
							{/each}
						</select>
					</div>

					<div>
						<label for="editMLineSelect" class="form-label">Penempatan Lini Produksi</label>
						<div class="input-group mb-2">
							<select
								id="editMLineSelect"
								class="form-select"
								bind:value={editLineToAdd}
								disabled={updating || availableLines.length === 0}
							>
								<option value="">
									{availableLines.length === 0
										? 'Semua lini sudah dipilih'
										: 'Pilih lini untuk ditambahkan...'}
								</option>
								{#each availableLines as pl (pl.id)}
									<option value={String(pl.id)}>{pl.name} - {pl.departmentName}</option>
								{/each}
							</select>
							<button
								type="button"
								class="btn btn-outline-primary"
								onclick={addEditLine}
								disabled={updating || !editLineToAdd}
							>
								<i class="fas fa-plus"></i>Tambah
							</button>
						</div>

						{#if editLineIds.length === 0}
							<div class="cell-sub text-danger">Minimal satu lini produksi wajib dipilih.</div>
						{:else}
							<div class="d-flex flex-wrap gap-2">
								{#each editLineIds as lid (lid)}
									{@const lineObj = lines.find((l) => l.id === lid)}
									<span class="app-tag app-tag-primary">
										{lineObj ? `${lineObj.name} (${lineObj.departmentName})` : `Lini #${lid}`}
										<button
											type="button"
											onclick={() => removeEditLine(lid)}
											disabled={updating}
											aria-label="Hapus lini"
										>
											<i class="fas fa-times"></i>
										</button>
									</span>
								{/each}
							</div>
						{/if}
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