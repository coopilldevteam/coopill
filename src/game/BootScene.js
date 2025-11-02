import Phaser from 'phaser'
import CoopScene from './CoopScene.js'

export default class BootScene extends Phaser.Scene {
  constructor() { super('BootScene') }

  preload() {
    // Simple asset loading for Vite dev server - assets are in public/assets/
    const assetsToLoad = {
      'chicken': 'chicken.png',
      'egg': 'egg.png',
      'pill-blue': 'pill-blue.png',
      'pill-red': 'pill-red.png',
      'pill-gold': 'pill-gold.png',
      'arrow': 'arrow.png',
      'bg-coop': 'bg-coop.png'
    }

    Object.entries(assetsToLoad).forEach(([key, filename]) => {
      const url = `/assets/${filename}` // Direct path for public assets
      this.load.image(key, url)
    })

    // Load sound files
    const soundsToLoad = {
      'chicken': 'chicken.mp3',
      'shoot': 'shoot.mp3',
      'hit': 'hit.mp3',
      'score': 'score.mp3',
      'over': 'over.mp3'
    }

    Object.entries(soundsToLoad).forEach(([key, filename]) => {
      const url = `/sound/${filename}` // Direct path for public sound files
      this.load.audio(key, url)
    })

    this.load.on('complete', () => {
      console.log('[BootScene] All assets loaded successfully')
    })

    this.load.on('loaderror', (file) => {
      console.error('[BootScene] Failed to load asset:', file.key, file.src)
    })
  }

  create() {
    // NOTE: Removed debug chicken display so only `bg-coop` is used as the
    // game background. Keeping BootScene visual-free prevents other sprites
    // from appearing behind the main scene.

    // Ensure `CoopScene` is registered with the Scene Manager. The game
    // may have been created with only BootScene in some code paths, so
    // try to add the scene programmatically if it's not present.
    try {
      if (!this.scene.get('CoopScene')) {
        // `CoopScene` class is imported at the top of this file — add and start it.
        this.scene.add('CoopScene', CoopScene, true)
      } else {
        this.scene.start('CoopScene')
      }
    } catch (err) {
      // Fallback: if scene.get() isn't available for some Phaser versions,
      // attempt to add/start and log helpful info.
      console.warn('Failed checking CoopScene registration, attempting to add/start anyway', err)
      this.scene.add('CoopScene', CoopScene, true)
    }
  }
}