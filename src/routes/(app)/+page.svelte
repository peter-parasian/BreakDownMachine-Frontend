<script lang="ts">
	import { onMount } from 'svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import { formatRoleLabel } from '$lib/utils/constants';

	let activeSlide = $state(0);

	let firstName = $derived((auth.user?.name || '').split(' ')[0]);
	let roleLabel = $derived(formatRoleLabel(auth.user?.role));

	const slides = [
		{
			title: 'Fasilitas Produksi Modern',
			tag: 'Smart Manufacturing',
			desc: 'Teknologi manufaktur terdepan dengan standar kualitas internasional untuk menghasilkan produk elektronik berkualitas tinggi.',
			img: 'https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?auto=format&fit=crop&w=1200&h=420&q=80'
		},
		{
			title: 'Tim Maintenance Profesional',
			tag: '24/7 Technical Support',
			desc: 'Tim teknisi berpengalaman yang siap melakukan perawatan dan perbaikan mesin dengan respons cepat 24/7.',
			img: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1200&h=420&q=80'
		},
		{
			title: 'Quality Control',
			tag: 'Zero-Defect Standard',
			desc: 'Sistem kontrol kualitas yang ketat untuk memastikan setiap produk memenuhi standar kualitas terbaik.',			
			img: 'https://images.unsplash.com/photo-1518709268805-4e9042af2176?auto=format&fit=crop&w=1200&h=420&q=80'
		},
		{
			title: 'Smart Factory Technology',
			tag: 'Industry 4.0',
			desc: 'Implementasi teknologi Industry 4.0 dengan sistem monitoring dan reporting otomatis untuk efisiensi maksimal.',
			img: 'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?auto=format&fit=crop&w=1200&h=420&q=80'
		}
	];

	const infoCards = [
		{
			icon: 'fa-cogs',
			title: 'Sistem Pelaporan',
			desc: 'Laporkan kerusakan mesin dengan mudah dan cepat melalui sistem digital terintegrasi.'
		},
		{
			icon: 'fa-clock',
			title: 'Respons Cepat',
			desc: 'Tim maintenance siap memberikan respons dalam waktu kurang dari 30 menit.'
		},
		{
			icon: 'fa-chart-line',
			title: 'Monitoring Real-time',
			desc: 'Pantau status perbaikan dan jadwal maintenance secara real-time.'
		}
	];

	onMount(() => {
		const timer = setInterval(() => {
			activeSlide = (activeSlide + 1) % slides.length;
		}, 4500);
		return () => clearInterval(timer);
	});
</script>

<PageHeader title="Selamat datang, {firstName}">
	<span class="app-tag">{roleLabel}</span>
	<span class="text-body-secondary">
		{new Date().toLocaleDateString('id-ID', {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		})}
	</span>
</PageHeader>

<div class="card overflow-hidden mb-3">
	<div class="position-relative">
		<img
			src={slides[activeSlide].img}
			alt={slides[activeSlide].title}
			width="1200"
			height="420"
			class="app-carousel-img"
		/>

		<div class="app-carousel-caption">
			<span class="badge bg-primary rounded-pill mb-2">{slides[activeSlide].tag}</span>
			<div class="fw-semibold fs-6 mb-1">{slides[activeSlide].title}</div>
			<p class="mb-0" style="max-width: 680px; color: rgba(255, 255, 255, 0.85);">
				{slides[activeSlide].desc}
			</p>
		</div>

		<button
			type="button"
			class="app-arrow"
			style="left: 1rem;"
			onclick={() => (activeSlide = (activeSlide - 1 + slides.length) % slides.length)}
			aria-label="Sebelumnya"
		>
			<i class="fas fa-chevron-left"></i>
		</button>
		<button
			type="button"
			class="app-arrow"
			style="right: 1rem;"
			onclick={() => (activeSlide = (activeSlide + 1) % slides.length)}
			aria-label="Selanjutnya"
		>
			<i class="fas fa-chevron-right"></i>
		</button>

		<div class="app-dots">
			{#each slides as slide, idx (slide.title)}
				<button
					type="button"
					class={['app-dot', activeSlide === idx && 'active']}
					onclick={() => (activeSlide = idx)}
					aria-label="Slide {idx + 1}"
				></button>
			{/each}
		</div>
	</div>
</div>

<div class="row g-3">
	{#each infoCards as card (card.title)}
		<div class="col-md-4">
			<div class="card h-100">
				<div class="card-body d-flex gap-3">
					<div class="app-icon-box app-icon-box-primary"><i class={['fas', card.icon]}></i></div>
					<div>
						<div class="fw-semibold mb-1">{card.title}</div>
						<div class="text-body-secondary">{card.desc}</div>
					</div>
				</div>
			</div>
		</div>
	{/each}
</div>