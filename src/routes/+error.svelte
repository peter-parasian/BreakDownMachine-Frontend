<script lang="ts">
	import { page } from '$app/state';
</script>

<div class="min-vh-100 d-flex align-items-center justify-content-center p-4 bg-body-tertiary">
	<div class="card text-center" style="max-width: 440px; width: 100%;">
		<div class="card-body p-4 p-md-5">
			<div class="app-icon-box app-icon-box-danger mx-auto mb-3" style="width: 3rem; height: 3rem;">
				<i class="fas fa-exclamation-triangle"></i>
			</div>
			<h1 class="h4 fw-semibold mb-2 tnum">{page.status}</h1>
			<p class="text-body-secondary mb-4">
				{page.error?.message || 'Halaman yang Anda cari tidak ditemukan atau tidak tersedia.'}
			</p>
			<a href="/" class="btn btn-primary">
				<i class="fas fa-home"></i>Kembali ke Beranda
			</a>
		</div>
	</div>
</div>