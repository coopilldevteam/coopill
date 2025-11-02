import { createApp } from 'vue'
import App from './App.vue'

const app = createApp(App)

// Mount the Vue app first so the `#game-container` element exists in the DOM.
app.mount('#app')