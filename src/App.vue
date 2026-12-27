<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterView } from 'vue-router'
import SplashScreen from './components/SplashScreen.vue'
import WelcomeDialog from './components/WelcomeDialog.vue'
import { useAuthStore } from './stores/auth'

const auth = useAuthStore()
const showSplash = ref(true)
let splashTimer

onMounted(() => {
  splashTimer = setTimeout(() => {
    showSplash.value = false
  }, 5000)
})

onBeforeUnmount(() => clearTimeout(splashTimer))
</script>

<template>
  <SplashScreen v-if="showSplash" @skip="showSplash = false" />
  <RouterView v-else />
  <WelcomeDialog
    v-if="!showSplash && auth.isAuthenticated && auth.showWelcome"
    :user="auth.user"
    :fallback="auth.tokenPayload"
    :loading="auth.loadingUser"
    :error="auth.userError"
    :method="auth.loginMethod"
    @close="auth.dismissWelcome()"
  />
</template>
