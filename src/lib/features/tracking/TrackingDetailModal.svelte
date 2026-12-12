<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { operationsApi } from '$lib/api/operationsApi';
	import { auth } from '$lib/state/auth.svelte';
	import { notificationState } from '$lib/state/notifications.svelte';
	import { Resource } from '$lib/state/resource.svelte';
	import { subscribeTableSync } from '$lib/state/sync.svelte';
	import type {
		DamageReportTrackingDetailResponse,
		DamageReportTrackingSummaryResponse,
		TrackingEventResponse
	} from '$lib/types/operations';
	import {
		formatRoleLabel,
		getMachineStatusBadgeClass,
		getTrackingStageMeta,
		resolveTrackingAction
	} from '$lib/utils/constants';
	import { formatServerDate, formatServerDateTime } from '$lib/utils/date';
	import TrackingProgressBar from './TrackingProgressBar.svelte';

	interface Props {
		reportId: number;
		initialSummary?: DamageReportTrackingSummaryResponse | null;
		onclose: () => void;
	}

	let { reportId, initialSummary = null, onclose }: Props = $props();

	const detailResource = new Resource<DamageReportTrackingDetailResponse, number>(
		(id, signal) => operationsApi.getDamageReportTrackingDetail(id, signal)
	);

	let detail = $derived(detailResource.data);
	let report = $derived(detail?.report ?? initialSummary);
	let timeline = $derived(detail?.timeline ?? []);
	let loading = $derived(detailResource.loading && detail === null);
	let stageMeta = $derived(getTrackingStageMeta(report?.currentStage ?? 'MenungguValidasi'));
	let actionLink = $derived(
		report ? resolveTrackingAction(report, auth.user?.role) : null
	);

	onMount(() => {
		void detailResource.load(reportId);
		const unsub = subscribeTableSync((silent = true) =>
			detailResource.load(reportId, { silent })
		);
		const handleKeydown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onclose();
		};
		window.addEventListener('keydown', handleKeydown);
		return () => {
			unsub();
			window.removeEventListener('keydown', handleKeydown);
			detailResource.abort();
		};
	});

	let seenNotifTick = notificationState.notificationTick;
	$effect(() => {
		const tick = notificationState.notificationTick;
		if (tick === seenNotifTick) return;
		seenNotifTick = tick;
		untrack(() => void detailResource.load(reportId, { silent: true }));
	});

	function getTimelineItemClass(state: TrackingEventResponse['state']): string {
		if (state === 'Done') return 'is-done';
		if (state === 'Rejected') return 'is-rejected';
		return 'is-waiting';
	}

	function getTimelineIcon(state: TrackingEventResponse['state']): string {
		if (state === 'Done') return 'fa-check';
		if (state === 'Rejected') return 'fa-times';
		return 'fa-clock';
	}
</script>

<div class="modal-backdrop fade show"></div>
<div
	class="modal fade show d-block"
	tabindex="-1"
	role="dialog"
	aria-modal="true"
	aria-labelledby="trackingDetailTitle"
	onclick={(e) => {
		if (e.target === e.currentTarget) onclose();
	}}
>
	<div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
		<div class="modal-content">
			<div class="modal-header">
				<div class="d-flex align-items-center gap-2 flex-wrap min-w-0">
					<span class="badge bg-body-secondary text-body border tnum">#{reportId}</span>
					<h2 id="trackingDetailTitle" class="modal-title text-truncate">
						{report?.machineName ?? 'Detail Pelacakan Kasus'}
					</h2>
					{#if report && !report.isClosed && report.machineStatus}
						<span class={['badge', getMachineStatusBadgeClass(report.machineStatus)]}>
							{report.machineStatus}
						</span>
					{/if}
				</div>
				<button
					type="button"
					class="btn-close"
					onclick={onclose}
					aria-label="Tutup modal"
				></button>
			</div>

			<div class="modal-body">
				{#if detailResource.error && !report}
					<div class="alert alert-danger mb-0" role="alert">
						<i class="fas fa-exclamation-circle me-2"></i>
						{detailResource.error}
					</div>
				{:else if report}
					<div class="app-section">
						<div class="d-flex align-items-start justify-content-between flex-wrap gap-2 mb-3">
							<div>
								<div class="cell-sub mb-1">Status Saat Ini</div>
								<div class="fw-semibold">{report.currentStageLabel}</div>
							</div>
							<span class={['badge', stageMeta.badgeClass]}>
								<i class={['fas', stageMeta.icon, 'me-1']}></i>
								{stageMeta.shortLabel}
							</span>
						</div>

						<TrackingProgressBar
							currentStage={report.currentStage}
							stepNumber={report.stepNumber}
							totalSteps={report.totalSteps}
							showLabels={true}
						/>

						{#if report.waitingForRole}
							<div
								class="d-flex align-items-center gap-2 mt-3 px-3 py-2 rounded border bg-body-tertiary"
							>
								<i class="fas fa-user-clock text-primary"></i>
								<span class="cell-sub">Menunggu tindakan dari:</span>
								<span class="fw-medium">{formatRoleLabel(report.waitingForRole)}</span>
							</div>
						{/if}
					</div>

					<div class="app-section">
						<h3 class="app-section-title">Informasi Kasus</h3>
						<dl class="app-kv app-kv-3">
							<div>
								<dt>Unit Bisnis / Lini</dt>
								<dd>{report.departmentName} · {report.lineName}</dd>
							</div>
							<div>
								<dt>Pelapor</dt>
								<dd>
									{report.reportedByName}
									{#if report.reportedById === auth.user?.id}
										<span class="app-tag app-tag-primary ms-1">Anda</span>
									{/if}
								</dd>
							</div>
							<div>
								<dt>Waktu Laporan</dt>
								<dd class="tnum">{formatServerDateTime(report.reportedAt)} WIB</dd>
							</div>
							<div>
								<dt>Rencana Jadwal</dt>
								<dd class="tnum">
									{report.scheduleDate
										? formatServerDate(report.scheduleDate, {
												day: '2-digit',
												month: 'short',
												year: 'numeric'
											})
										: 'Belum dijadwalkan'}
								</dd>
							</div>
							<div>
								<dt>Waktu Selesai</dt>
								<dd class="tnum">
									{report.repairCompletionTime
										? `${formatServerDateTime(report.repairCompletionTime)} WIB`
										: '-'}
								</dd>
							</div>
							<div>
								<dt>Progres Tahapan</dt>
								<dd class="tnum">Tahap {report.stepNumber} dari {report.totalSteps}</dd>
							</div>
							<div class="full">
								<dt>Deskripsi Kerusakan</dt>
								<dd class="text-body-secondary">{report.description}</dd>
							</div>
						</dl>
					</div>

					<div class="app-section">
						<h3 class="app-section-title">
							<span>Riwayat & Jejak Proses</span>
							{#if detailResource.loading}
								<span
									class="spinner-border spinner-border-sm text-primary"
									role="status"
									aria-label="Memperbarui"
								></span>
							{/if}
						</h3>

						{#if loading}
							<div class="app-empty">
								<span
									class="spinner-border spinner-border-sm text-primary me-2"
									role="status"
								></span>
								Memuat riwayat pelacakan...
							</div>
						{:else if timeline.length === 0}
							<div class="app-empty">Belum ada riwayat kejadian tercatat.</div>
						{:else}
							<div class="app-timeline">
								{#each timeline as ev, idx (`${ev.code}-${idx}`)}
									<div class={['app-timeline-item', getTimelineItemClass(ev.state)]}>
										<span class="app-timeline-dot">
											<i class={['fas', getTimelineIcon(ev.state)]}></i>
										</span>

										<div class="d-flex align-items-baseline justify-content-between flex-wrap gap-2">
											<div class="fw-medium">{ev.title}</div>
											<div class="cell-sub tnum">
												{#if ev.occurredAt}
													{formatServerDateTime(ev.occurredAt)} WIB
												{:else if ev.state === 'Waiting'}
													Sedang berlangsung
												{:else}
													Waktu tidak tercatat
												{/if}
											</div>
										</div>

										{#if ev.actorName || ev.actorRole}
											<div class="cell-sub mt-1">
												{#if ev.actorName}
													<span class="fw-medium text-body">{ev.actorName}</span>
												{/if}
												{#if ev.actorRole}
													<span>
														{ev.actorName ? ' · ' : 'PIC: '}
														{formatRoleLabel(ev.actorRole)}
													</span>
												{/if}
											</div>
										{/if}

										{#if ev.notes}
											<div class="app-timeline-notes text-body-secondary">{ev.notes}</div>
										{/if}
									</div>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
			</div>

			<div class="modal-footer justify-content-between">
				<div>
					{#if actionLink}
						<a href={actionLink.href} class="btn btn-primary" onclick={onclose}>
							<i class="fas fa-arrow-right"></i>
							{actionLink.label} Sekarang
						</a>
					{/if}
				</div>
				<button type="button" class="btn btn-outline-secondary" onclick={onclose}>Tutup</button>
			</div>
		</div>
	</div>
</div>