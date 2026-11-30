const SYNC_CHANNEL_NAME = 'breakdown_maintenance_sync_v1';
const SYNC_STORAGE_KEY = 'breakdown_maintenance_sync_ping_v1';

class SyncState {
	dataTick = $state(0);
}

export const syncState = new SyncState();

let syncChannel: BroadcastChannel | null = null;

export function notifyDataChanged(source: 'local' | 'remote' = 'local') {
	syncState.dataTick += 1;
	if (source !== 'local' || typeof window === 'undefined') return;

	try {
		if (typeof BroadcastChannel !== 'undefined') {
			if (!syncChannel) {
				syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
			}
			syncChannel.postMessage({ ts: Date.now() });
		}
	} catch {
		// Abaikan jika BroadcastChannel tidak tersedia
	}

	try {
		localStorage.setItem(SYNC_STORAGE_KEY, String(Date.now()));
	} catch {
		// Abaikan error localStorage
	}
}

function isTabVisible(): boolean {
	return typeof document === 'undefined' || document.visibilityState === 'visible';
}

export function subscribeTableSync(
	reloadFn: (silent?: boolean) => Promise<void> | void,
	options: { intervalMs?: number; isPaused?: () => boolean } = {}
): () => void {
	const { intervalMs = 5000, isPaused = () => false } = options;
	let timer: ReturnType<typeof setInterval> | null = null;

	const triggerSilentReload = () => {
		if (!isTabVisible() || isPaused()) return;
		void reloadFn(true);
	};

	const startTimer = () => {
		if (timer !== null) return;
		timer = setInterval(triggerSilentReload, intervalMs);
	};

	const stopTimer = () => {
		if (timer !== null) {
			clearInterval(timer);
			timer = null;
		}
	};

	const handleVisibility = () => {
		if (isTabVisible()) {
			triggerSilentReload();
			startTimer();
		} else {
			stopTimer();
		}
	};

	const handleFocus = () => triggerSilentReload();
	const handleOnline = () => triggerSilentReload();
	const handleStorage = (e: StorageEvent) => {
		if (e.key === SYNC_STORAGE_KEY) {
			notifyDataChanged('remote');
			triggerSilentReload();
		}
	};

	let bc: BroadcastChannel | null = null;
	try {
		if (typeof BroadcastChannel !== 'undefined') {
			bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
			bc.onmessage = () => {
				notifyDataChanged('remote');
				triggerSilentReload();
			};
		}
	} catch {
		// Abaikan jika BroadcastChannel gagal
	}

	document.addEventListener('visibilitychange', handleVisibility);
	window.addEventListener('focus', handleFocus);
	window.addEventListener('online', handleOnline);
	window.addEventListener('storage', handleStorage);

	if (isTabVisible()) {
		startTimer();
	}

	return () => {
		stopTimer();
		document.removeEventListener('visibilitychange', handleVisibility);
		window.removeEventListener('focus', handleFocus);
		window.removeEventListener('online', handleOnline);
		window.removeEventListener('storage', handleStorage);
		if (bc) {
			try {
				bc.close();
			} catch {
				// Abaikan error penutupan channel
			}
		}
	};
}