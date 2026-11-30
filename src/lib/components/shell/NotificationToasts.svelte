<script lang="ts">
	import { goto } from '$app/navigation';
	import { operationsApi } from '$lib/api/operationsApi';
	import {
		dismissToast,
		NOTIFICATION_TOAST_DURATION_MS,
		notificationState,
		refreshUnreadCount
	} from '$lib/state/notifications.svelte';
	import type { ToastItem } from '$lib/types/common';

	let toasts = $derived([...notificationState.toasts].reverse());

	async function openToast(toast: ToastItem) {
		dismissToast(toast.key);
		if (toast.notifId !== null) {
			try {
				await operationsApi.markNotificationRead(toast.notifId);
				await refreshUnreadCount();
			} catch {
				// Abaikan kegagalan sementara saat menandai dibaca
			}
			notificationState.notificationTick += 1;
		}
		if (toast.targetRoute) {
			await goto(toast.targetRoute);
		}
	}
</script>

{#if toasts.length > 0}
	<div class="app-toast-stack" aria-live="polite">
		{#each toasts as toast (toast.key)}
			<div class={['app-toast', `app-toast-${toast.tone}`]} role="status">
				<div class={['app-icon-box', `app-icon-box-${toast.tone}`]}>
					<i class={['fas', toast.icon]}></i>
				</div>

				<button type="button" class="app-toast-body" onclick={() => openToast(toast)}>
					<span class="app-toast-title">{toast.title}</span>
					<span class="app-toast-msg">{toast.message}</span>
				</button>

				<button
					type="button"
					class="btn-close app-toast-close"
					aria-label="Tutup"
					onclick={() => dismissToast(toast.key)}
				></button>

				<span
					class="app-toast-progress"
					style:animation-duration="{NOTIFICATION_TOAST_DURATION_MS}ms"
				></span>
			</div>
		{/each}
	</div>
{/if}