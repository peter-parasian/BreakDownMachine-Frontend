export class Resource<T, P = void> {
	data = $state.raw<T | null>(null);
	error = $state<string | null>(null);
	loading = $state(false);
	#ctrl: AbortController | null = null;
	#fetcher: (param: P, signal: AbortSignal) => Promise<T>;

	constructor(fetcher: (param: P, signal: AbortSignal) => Promise<T>) {
		this.#fetcher = fetcher;
	}

	async load(param: P, options: { silent?: boolean } = {}) {
		this.#ctrl?.abort();
		const ctrl = (this.#ctrl = new AbortController());
		if (!options.silent) {
			this.loading = true;
		}
		this.error = null;
		try {
			const result = await this.#fetcher(param, ctrl.signal);
			if (!ctrl.signal.aborted) {
				this.data = result;
			}
		} catch (e) {
			if ((e as Error).name !== 'AbortError' && !ctrl.signal.aborted) {
				this.error = (e as Error).message;
			}
		} finally {
			if (!ctrl.signal.aborted && !options.silent) {
				this.loading = false;
			}
		}
	}

	abort() {
		this.#ctrl?.abort();
	}
}