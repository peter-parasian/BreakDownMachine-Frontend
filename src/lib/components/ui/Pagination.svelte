<script lang="ts">
	interface PageToken {
		id: string;
		value: number | '...';
	}

	interface Props {
		totalItems?: number;
		currentPage?: number;
		pageSize?: number;
		pageSizeOptions?: number[];
		itemLabel?: string;
		onPageChange?: (page: number) => void;
		onPageSizeChange?: (size: number) => void;
	}

	let {
		totalItems = 0,
		currentPage = $bindable(1),
		pageSize = $bindable(5),
		pageSizeOptions = [5, 10, 20, 50],
		itemLabel = 'data',
		onPageChange,
		onPageSizeChange
	}: Props = $props();

	let totalPages = $derived(Math.max(1, Math.ceil(totalItems / pageSize)));
	let clampedPage = $derived(Math.min(Math.max(1, currentPage), totalPages));
	let startItem = $derived(totalItems === 0 ? 0 : (clampedPage - 1) * pageSize + 1);
	let endItem = $derived(Math.min(clampedPage * pageSize, totalItems));

	let visiblePages = $derived.by((): PageToken[] => {
		if (totalPages <= 5) {
			return Array.from({ length: totalPages }, (_, i) => ({
				id: `page-${i + 1}`,
				value: i + 1
			}));
		}
		const tokens: PageToken[] = [{ id: 'page-1', value: 1 }];
		if (clampedPage > 3) tokens.push({ id: 'ellipsis-left', value: '...' });
		for (
			let i = Math.max(2, clampedPage - 1);
			i <= Math.min(totalPages - 1, clampedPage + 1);
			i++
		) {
			tokens.push({ id: `page-${i}`, value: i });
		}
		if (clampedPage < totalPages - 2) tokens.push({ id: 'ellipsis-right', value: '...' });
		tokens.push({ id: `page-${totalPages}`, value: totalPages });
		return tokens;
	});

	function selectPage(nextPage: number) {
		const target = Math.min(Math.max(1, nextPage), totalPages);
		currentPage = target;
		onPageChange?.(target);
	}

	function handlePageSizeChange(e: Event) {
		const nextSize = Number((e.currentTarget as HTMLSelectElement).value);
		pageSize = nextSize;
		currentPage = 1;
		onPageSizeChange?.(nextSize);
	}
</script>

<div class="app-table-footer">
	<span class="text-body-secondary">
		Menampilkan
		<strong class="text-body fw-medium tnum">{startItem}–{endItem}</strong>
		dari
		<strong class="text-body fw-medium tnum">{totalItems}</strong>
		{itemLabel}
	</span>

	<div class="d-flex align-items-center flex-wrap gap-3">
		<div class="d-flex align-items-center gap-2">
			<label for="pageSizeSelect-{itemLabel}" class="mb-0 text-body-secondary">Baris</label>
			<select
				id="pageSizeSelect-{itemLabel}"
				class="form-select form-select-sm"
				style="width: auto;"
				value={pageSize}
				onchange={handlePageSizeChange}
			>
				{#each pageSizeOptions as opt (opt)}
					<option value={opt}>{opt}</option>
				{/each}
			</select>
		</div>

		{#if totalPages > 1}
			<nav aria-label="Navigasi halaman">
				<ul class="pagination app-pager mb-0">
					<li class={['page-item', clampedPage === 1 && 'disabled']}>
						<button
							type="button"
							class="page-link"
							onclick={() => selectPage(clampedPage - 1)}
							disabled={clampedPage === 1}
							aria-label="Halaman sebelumnya"
						>
							<i class="fas fa-chevron-left"></i>
						</button>
					</li>

					{#each visiblePages as token (token.id)}
						{#if token.value === '...'}
							<li class="page-item disabled">
								<span class="page-link">…</span>
							</li>
						{:else}
							<li class={['page-item', clampedPage === token.value && 'active']}>
								<button
									type="button"
									class="page-link"
									onclick={() => selectPage(Number(token.value))}
								>
									{token.value}
								</button>
							</li>
						{/if}
					{/each}

					<li class={['page-item', clampedPage === totalPages && 'disabled']}>
						<button
							type="button"
							class="page-link"
							onclick={() => selectPage(clampedPage + 1)}
							disabled={clampedPage === totalPages}
							aria-label="Halaman berikutnya"
						>
							<i class="fas fa-chevron-right"></i>
						</button>
					</li>
				</ul>
			</nav>
		{/if}
	</div>
</div>