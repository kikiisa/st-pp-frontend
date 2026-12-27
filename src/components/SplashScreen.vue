<script setup>
import AppShell from './AppShell.vue'
import logoKabGor from '../assets/logokabgor.png'

defineEmits(['skip'])
</script>

<template>
  <AppShell shell-class="bg-brand-900 text-paper">
    <div
      class="pointer-events-none absolute inset-0"
      aria-hidden="true"
      style="
        background:
          radial-gradient(34rem 26rem at 50% 24%, rgba(68, 49, 153, 0.55), transparent 66%),
          radial-gradient(26rem 20rem at 80% 92%, rgba(223, 48, 28, 0.18), transparent 62%);
      "
    />

    <main
      class="app-scroll relative flex flex-1 flex-col items-center justify-center px-8 text-center"
      role="status"
      aria-live="polite"
      aria-label="Menyiapkan layanan e-TPP"
    >
      <div class="enter" style="--d: 0.04s">
        <div
          class="relative mx-auto grid h-24 w-24 place-items-center rounded-[26px] bg-white/95 p-2 shadow-lift ring-1 ring-white/20 backdrop-blur"
        >
          <img
            :src="logoKabGor"
            alt="Lambang Kabupaten Gorontalo"
            class="h-full w-full object-contain"
          />
          <span
            class="absolute top-3 right-3 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-white"
          />
        </div>

        <p
          class="mt-6 font-serif text-[42px] leading-none tracking-tight italic"
        >
          ST-TPP
        </p>
        <p
          class="mt-2.5 text-[9.5px] font-bold tracking-[.24em] text-brand-200 uppercase"
        >
          Kabupaten Gorontalo
        </p>
        <p
          class="mx-auto mt-5 max-w-68 text-[11.5px] leading-relaxed text-paper/65"
        >
          Rincian TPP dan potongan ASN dalam satu tampilan yang ringkas.
        </p>
      </div>

      <div class="enter mt-12" style="--d: 0.28s">
        <div class="mx-auto h-1 w-40 overflow-hidden rounded-full bg-white/15">
          <div class="splash-bar h-full w-1/2 rounded-full bg-paper" />
        </div>
        <p
          class="mt-3.5 text-[9px] font-semibold tracking-[.2em] text-brand-200 uppercase"
        >
          Menyiapkan layanan
        </p>
      </div>
    </main>

    <footer class="relative shrink-0 pb-8 text-center">
      <p class="text-[9px] text-paper/45">ST-PP v1.0.0 </p>
     
    </footer>
  </AppShell>
</template>

<style scoped>
@keyframes splashbar {
  0% {
    transform: translateX(-120%);
  }
  100% {
    transform: translateX(320%);
  }
}
.splash-bar {
  animation: splashbar 1.5s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}
</style>
