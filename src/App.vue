<template>
  <div class="relative w-screen h-screen bg-gray-900 overflow-hidden"
       @keydown.space.prevent="handleSpaceInWelcome"
       @keydown="handleGlobalKeydown"
       tabindex="0"
       ref="gameContainer">
    <!-- Game Header -->
    <header class="fixed top-0 left-0 right-0 z-50 bg-black/30 backdrop-blur-md border-b border-white/20">
      <div class="flex items-center justify-between px-6 py-3">
        <div class="flex items-center gap-4">
          <div class="flex items-center gap-2">
            <img :src="chickenUrl" alt="chicken" class="w-6 h-6 object-contain" />
            <input
              v-if="editingUsername"
              v-model="username"
              @blur="saveUsername"
              @keydown.enter="saveUsername"
              class="bg-transparent border-b border-white/50 text-white font-semibold outline-none px-1"
              ref="usernameInput"
            />
            <span
              v-else
              @click="editUsername"
              class="text-white font-semibold cursor-pointer hover:text-cyan-400 transition-colors"
            >
              {{ username || 'Anonymous' }}
            </span>
          </div>
          <div class="text-white/70 text-sm">Best: {{ highScore }}</div>
        </div>
        
        <div class="flex items-center gap-6">
          <div class="text-right">
            <div class="text-cyan-400 text-xl font-bold">{{ currentScore }}</div>
            <div class="text-white/70 text-xs">Score</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="flex gap-1">
              <div class="w-3 h-3 bg-blue-500 rounded-full" :class="{ 'ring-2 ring-blue-400': currentAmmo === 'blue' }"></div>
              <div class="w-3 h-3 bg-red-500 rounded-full" :class="{ 'ring-2 ring-red-400': currentAmmo === 'red' }"></div>
              <div class="w-3 h-3 bg-yellow-400 rounded-full" :class="{ 'ring-2 ring-yellow-400': currentAmmo === 'gold' }"></div>
            </div>
            <div class="text-white text-sm">
              <span v-if="currentAmmo === 'blue'">{{ ammo.blue }}</span>
              <span v-else-if="currentAmmo === 'red'">{{ ammo.red }}</span>
              <span v-else>{{ ammo.gold }}</span>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Game Canvas -->
    <div id="game-container" class="absolute inset-0 pt-16"></div>
    
    <!-- Welcome box -->
    <div v-if="showWelcome" class="fixed z-60 inset-0 flex items-center justify-center pointer-events-none">
      <div class="pointer-events-auto bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-8 w-11/12 max-w-2xl shadow-2xl text-gray-100">
        <div class="text-center">
          <img :src="chickenUrl" alt="chicken" class="w-20 h-20 object-contain mx-auto mb-6 animate-bounce" />
          <h1 class="text-5xl font-bold mb-4 text-white">Welcome to Coopill</h1>
          <p class="mb-6 text-xl text-gray-200">Control the chicken, dodge arrows, and collect moving pills to score points!</p>
          <ul class="list-disc text-left mb-6 space-y-2 max-w-lg mx-auto">
            <li><strong>Move:</strong> Arrow keys or W/A/S/D</li>
            <li><strong>Shoot:</strong> SPACE (consumes ammo)</li>
            <li><strong>Chase colorful pills</strong> that move randomly around the screen</li>
            <li><strong>Dodge red arrows</strong> - one hit and you're done!</li>
            <li><strong>Mobile:</strong> Touch and drag to move</li>
          </ul>
          <div class="flex justify-center">
            <button @click="startGame" class="px-8 py-4 bg-white/20 hover:bg-white/30 text-white rounded-lg font-semibold transition-all transform hover:scale-105 backdrop-blur-sm">Start Game</button>
          </div>
          <p class="mt-4 text-sm text-gray-300">Press SPACE or tap the button to start</p>
        </div>
      </div>
    </div>
    
    <!-- Game Instructions (always visible) -->
    <div v-if="!showWelcome" class="fixed bottom-4 left-4 z-40 bg-black/30 backdrop-blur-sm border border-white/20 rounded-lg p-3 text-white text-sm max-w-xs">
      <div class="space-y-1">
        <div><strong>Move:</strong> Arrow keys / WASD / Touch</div>
        <div><strong>Shoot:</strong> SPACE</div>
        <div><strong>Ammo:</strong> 1=Blue, 2=Red, 3=Gold</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import Phaser from 'phaser'
import BootScene from './game/BootScene.js'
import CoopScene from './game/CoopScene.js'

const showWelcome = ref(true)
const editingUsername = ref(false)
const username = ref(localStorage.getItem('coopill-username') || '')
const highScore = ref(parseInt(localStorage.getItem('coopill-highscore') || '0'))
const currentScore = ref(0)
const currentAmmo = ref('blue')
const ammo = ref({ blue: 30, red: 10, gold: 1 })
let game = null
let usernameInput = null
const gameContainer = ref(null)

const chickenUrl = 'assets/chicken.png'

function editUsername() {
  editingUsername.value = true
  setTimeout(() => {
    if (usernameInput.value) {
      usernameInput.value.focus()
    }
  }, 100)
}

function saveUsername() {
  editingUsername.value = false
  localStorage.setItem('coopill-username', username.value)
}

function updateScore(score) {
  // Force reactivity update multiple times to ensure it works
  currentScore.value = score
  currentScore.value = score
  if (score > highScore.value) {
    highScore.value = score
    localStorage.setItem('coopill-highscore', score.toString())
  }
}

function updateAmmo(ammoType, count) {
  ammo.value[ammoType] = count
  currentAmmo.value = ammoType
}

function updateCurrentAmmo(ammoType) {
  currentAmmo.value = ammoType
}

function handleSpaceInWelcome() {
  if (showWelcome.value) {
    startGame()
  }
}

function handleGlobalKeydown(event) {
  // Prevent space key from triggering game actions when welcome is open
  if (showWelcome.value && event.code === 'Space') {
    event.preventDefault()
    startGame()
  }
}

window.startPhaserGame = function() {
  if (game) {
    game.destroy(true)
  }

  const config = {
    type: Phaser.AUTO,
    width: window.innerWidth,
    height: window.innerHeight - 64,
    parent: 'game-container',
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { y: 0 },
        debug: false,
        fps: 60
      }
    },
    scene: [BootScene, CoopScene],
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH
    }
  }

  game = new Phaser.Game(config)
  
  // Remove existing listeners to prevent duplicates
  window.removeEventListener('score-update', updateScore)
  window.removeEventListener('ammo-update', updateAmmo)
  window.removeEventListener('current-ammo-update', updateCurrentAmmo)
  
  // Listen for game events
  window.addEventListener('score-update', (e) => updateScore(e.detail))
  window.addEventListener('ammo-update', (e) => updateAmmo(e.detail.type, e.detail.count))
  window.addEventListener('current-ammo-update', (e) => updateCurrentAmmo(e.detail))
}

function startGame() {
  if (typeof window.startPhaserGame === 'function') {
    window.startPhaserGame()
  }
  showWelcome.value = false
  // Focus the game container for keyboard controls
  setTimeout(() => {
    if (gameContainer.value) {
      gameContainer.value.focus()
    }
  }, 100)
}

onUnmounted(() => {
  if (game) {
    game.destroy(true)
  }
  window.removeEventListener('score-update', updateScore)
  window.removeEventListener('ammo-update', updateAmmo)
  window.removeEventListener('current-ammo-update', updateCurrentAmmo)
})

onMounted(() => {
  setTimeout(() => window.startPhaserGame(), 50)
})
</script>