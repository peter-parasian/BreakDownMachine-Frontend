import type { ThemeMode } from '$lib/types/common';

const THEME_STORAGE_KEY = 'breakdown_maintenance_theme_v1';

function readInitialTheme(): ThemeMode {
	if (typeof document === 'undefined') return 'light';
	try {
		const saved = localStorage.getItem(THEME_STORAGE_KEY);
		if (saved === 'dark' || saved === 'light') {
			document.documentElement.setAttribute('data-bs-theme', saved);
			return saved;
		}
	} catch {
		// Abaikan error akses storage
	}
	return 'light';
}

class ThemeState {
	mode = $state<ThemeMode>(readInitialTheme());

	set(mode: ThemeMode) {
		this.mode = mode;
		if (typeof document !== 'undefined') {
			document.documentElement.setAttribute('data-bs-theme', mode);
		}
		try {
			localStorage.setItem(THEME_STORAGE_KEY, mode);
		} catch {
			// Abaikan error akses storage
		}
	}
}

export const themeState = new ThemeState();