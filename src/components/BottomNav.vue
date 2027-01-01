<script setup>
import { RouterLink } from 'vue-router'
import { House, ReceiptText, RotateCcwClock, UserRound } from '@lucide/vue'
import AppFooter from './AppFooter.vue'

const items = [
  { label: 'Beranda', icon: House, to: { name: 'beranda' } },
  { label: 'Riwayat', icon: RotateCcwClock, to: { name: 'riwayat' } },
  { label: 'Rincian', icon: ReceiptText, to: { name: 'rincian' } },
  { label: 'Profil', icon: UserRound, to: { name: 'profil' } },
]
</script>

<template>
  <nav
    class="nav-safe shrink-0 border-t border-line/80 bg-paper/95 px-3 pt-2 backdrop-blur"
    aria-label="Navigasi utama"
  >
    <div class="flex items-stretch gap-1">
      <template v-for="item in items" :key="item.label">
        <RouterLink v-if="item.to" :to="item.to" class="nav-item">
          <span class="nav-ico">
            <component :is="item.icon" aria-hidden="true" />
          </span>
          <span>{{ item.label }}</span>
        </RouterLink>
        <a v-else href="#" class="nav-item" @click.prevent>
          <span class="nav-ico">
            <component :is="item.icon" aria-hidden="true" />
          </span>
          <span>{{ item.label }}</span>
        </a>
      </template>
    </div>
    <AppFooter compact />
  </nav>
</template>
