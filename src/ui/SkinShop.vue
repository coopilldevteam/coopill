<template>
  <div class="bg-purple-900/80 backdrop-blur-sm p-3 rounded-lg shadow-xl text-xs">
    <button @click="showAlert('Pepe Egg unlocked!')" 
            class="block w-full bg-gradient-to-r from-green-600 to-green-400 text-white py-2 px-3 rounded mb-2 hover:scale-105 transition">
      Pepe Egg
    </button>
    <button @click="showAlert('Solana Egg unlocked!')" 
            class="block w-full bg-gradient-to-r from-blue-600 to-cyan-400 text-white py-2 px-3 rounded hover:scale-105 transition">
      Solana Egg
    </button>
  </div>
</template>

<script setup>
function showAlert(message) {
  alert(message)
}
</script>