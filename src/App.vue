<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterView } from 'vue-router'
import SplashScreen from './components/SplashScreen.vue'
import WelcomeDialog from './components/WelcomeDialog.vue'
import InstallAppDialog from './components/InstallAppDialog.vue'
import { useAuthStore } from './stores/auth'
import { pwaState } from './services/pwa'

const auth = useAuthStore()
const showSplash = ref(true)
let splashTimer

const showInstallSuggestion = computed(
  () =>
    !showSplash.value &&
    auth.isAuthenticated &&
    auth.showInstallSuggestion &&
    !auth.showWelcome &&
    !pwaState.installed &&
    !pwaState.standalone,
)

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
  <InstallAppDialog
    v-if="showInstallSuggestion"
    @close="auth.dismissInstallSuggestion()"
  />
</template>
