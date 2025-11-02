<template>
  <div class="bg-indigo-900/90 backdrop-blur-sm text-pink-400 p-4 rounded-lg shadow-xl w-48 text-sm font-mono">
    <h3 class="text-lg font-bold text-yellow-300 mb-2">Top Hens</h3>
    <ol class="space-y-1">
      <li v-for="(s, i) in scores" :key="i" class="flex justify-between">
        <span>{{ s.name }}</span>
        <span class="text-yellow-200">{{ s.score.toLocaleString() }}</span>
      </li>
    </ol>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const scores = ref([
  { name: '0xHen', score: 99999 },
  { name: 'CluckLord', score: 87500 },
  { name: 'PillPusher', score: 72000 }
])

onMounted(() => {
  window.addEventListener('score-update', (e) => {
    scores.value.push({ name: 'You', score: e.detail })
    scores.value.sort((a, b) => b.score - a.score)
    scores.value = scores.value.slice(0, 5)
  })
})
</script>