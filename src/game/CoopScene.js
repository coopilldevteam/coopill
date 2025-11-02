import Phaser from 'phaser'

export default class CoopScene extends Phaser.Scene {
  constructor() {
    super('CoopScene')
    this.score = 0
    this.ammo = { blue: 30, red: 10, gold: 1 }
    this.currentAmmo = 'blue'
    this.thresholdsGiven = { 30: false, 60: false }
    this.combo = 0
    this.comboTimer = null
    this.wave = 1
    this.arrowSpeedMultiplier = 1
    this.chickenSpeedMultiplier = 1
    this.arrowSpeedLevel = 1
    this.chickenSpeedLevel = 1
    this.gameStarted = false
    this.objectPools = { // Memory optimization - object pools
      particles: [],
      floatingTexts: []
    }
  }

  create() {
    // Static background - no animation to save memory
    const bg = this.add.image(0, 0, 'bg-coop').setOrigin(0, 0)
    bg.setDisplaySize(this.scale.width, this.scale.height)

    // Player with optimized physics - MEMORY OPTIMIZED
    this.player = this.physics.add.sprite(this.scale.width * 0.2, this.scale.height * 0.5, 'chicken')
    this.player.setScale(0.125).setCollideWorldBounds(true)
    this.player.setDamping(true).setDrag(0.8)
    
    // MINIMAL animations to save memory
    this.createMinimalPlayerAnimations()

    // Optimized physics groups with stricter limits
    this.eggs = this.physics.add.group({ runChildUpdate: false })
    this.enemies = this.physics.add.group({ runChildUpdate: false })
    this.movingPills = this.physics.add.group({ runChildUpdate: false })
    this.staticPills = this.physics.add.group({ runChildUpdate: false })
    this.rewards = this.physics.add.group({ runChildUpdate: false })
    
    // Collision detection
    this.physics.add.collider(this.eggs, this.enemies, this.hitEnemy, null, this)
    this.physics.add.collider(this.player, this.enemies, this.gameOver, null, this)
    this.physics.add.overlap(this.player, this.movingPills, this.collectMovingPill, null, this)
    this.physics.add.overlap(this.player, this.staticPills, this.collectStaticPill, null, this)
    this.physics.add.overlap(this.player, this.rewards, this.collectReward, null, this)

    // Input handling
    this.cursors = this.input.keyboard.createCursorKeys()
    this.keys = this.input.keyboard.addKeys('W,A,S,D,ONE,TWO,THREE,SPACE')

    // FEWER moving pills to save memory
    this.spawnMovingPills()

    // SLOWER flying pills spawning to reduce memory usage
    this.flyingPillsSpawner = this.time.addEvent({
      delay: 5000, // Increased from 3000 to 5000ms
      callback: this.spawnFlyingPill,
      callbackScope: this,
      loop: true
    })

    // Fewer initial pills
    this.spawnInitialPills()

    // SLOWER arrow spawning
    this.arrowSpawner = this.time.addEvent({
      delay: 4500, // Increased from 3000 to 4500ms
      callback: this.spawnArrow,
      callbackScope: this,
      loop: true
    })

    // Mobile touch controls
    this.setupMobileControls()
    
    // Game state
    this.gameStarted = false
    
    // Global game start function
    window.startGameInPhaser = () => {
      this.startGame()
    }

    // Minimal UI systems
    this.initializeMinimalUISystems()

    console.log('CoopScene started successfully!')
    window.dispatchEvent(new CustomEvent('score-update', { detail: this.score }))
  }

  createMinimalPlayerAnimations() {
    // MINIMAL animation - just a very subtle breathing effect to save memory
    this.tweens.add({
      targets: this.player,
      scale: 0.128, // Very minimal breathing
      duration: 2000, // Slower animation
      yoyo: true,
      repeat: -1,
      ease: 'Linear' // Simpler easing
    })
  }

  spawnMovingPills() {
    const colors = ['blue', 'red', 'gold']
    
    // REDUCED from 6 to 3 pills to save memory
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        const x = Phaser.Math.Between(200, this.scale.width - 100)
        const y = Phaser.Math.Between(150, this.scale.height - 150)
        const color = colors[Phaser.Math.Between(0, colors.length - 1)]
        const pill = this.movingPills.create(x, y, `pill-${color}`)
        
        pill.setScale(0.06)
        pill.setCollideWorldBounds(true)
        pill.setBounce(1)
        
        // Slower velocity to reduce processing
        const getRandomVelocity = () => Phaser.Math.Between(-50, 50)
        pill.setVelocity(getRandomVelocity(), getRandomVelocity())
        
        // NO glow effect - removed stroke to save memory
        // NO AI behavior - removed direction changes to save memory
      }, i * 500) // Slower spawning
    }
  }

  spawnInitialPills() {
    for (let i = 0; i < 3; i++) {
      const x = Phaser.Math.Between(300, this.scale.width - 100)
      const y = Phaser.Math.Between(150, this.scale.height - 150)
      const pill = this.staticPills.create(x, y, 'pill-blue')
      pill.setScale(0.06) // 60% smaller
      pill.setVelocityX(Phaser.Math.Between(-25, 25))
    }
  }

  spawnFlyingPill() {
    const y = Phaser.Math.Between(150, this.scale.height - 150)
    const pillTypes = [
      { key: 'pill-gold', points: 30, color: 0xffff00 },
      { key: 'pill-red', points: 20, color: 0xff0000 },
      { key: 'pill-blue', points: 10, color: 0x00ffff }
    ]
    
    // Weighted random selection (more blue, less gold)
    const rand = Math.random()
    let selectedType
    if (rand < 0.6) selectedType = pillTypes[2] // 60% blue
    else if (rand < 0.85) selectedType = pillTypes[1] // 25% red
    else selectedType = pillTypes[0] // 15% gold
    
    const pill = this.movingPills.create(this.scale.width + 50, y, selectedType.key)
    
    pill.setScale(0.06)
    const speed = this.scale.width * 0.15 // EVEN SLOWER flying pills
    pill.setVelocityX(-speed)
    pill.setTint(selectedType.color)
    
    // Store points value
    pill.pointsValue = selectedType.points
    
    // NO particle trail effect - removed to save memory
  }

  initializeMinimalUISystems() {
    // MINIMAL floating text system - limited to 3 at a time
    this.floatingTexts = this.add.group()
    this.maxFloatingTexts = 3
    
    // Combo system - simplified
    this.comboText = this.add.text(0, 0, '', {
      fontSize: '18px', // Smaller text
      color: '#ffaa00',
      fontStyle: 'bold'
    }).setDepth(150)
  }

  update(time, delta) {
    // Arrow speed progression only - chicken has constant speed
    this.arrowSpeedLevel = Math.floor(this.score / 20) + 1
    
    // Precise movement system - controlled and responsive (80% slower, constant speed)
    const baseSpeed = this.scale.width * 0.3  // 80% reduction from 1.5 to 0.3 - CONSTANT SPEED
    const speed = baseSpeed  // No progression - always constant
    
    // Reset movement and track inputs
    this.player.setAcceleration(0)
    let moving = false
    
    // Horizontal movement
    if (this.cursors.left.isDown || this.keys.A.isDown || this.leftPressed) {
      this.player.setVelocityX(-speed)
      this.player.setFlipX(true)
      this.player.setTint(0x66ddff)
      moving = true
    } else if (this.cursors.right.isDown || this.keys.D.isDown || this.rightPressed) {
      this.player.setVelocityX(speed)
      this.player.setFlipX(false)
      this.player.setTint(0x66ddff)
      moving = true
    } else {
      this.player.setVelocityX(0) // Stop immediately when no horizontal input
    }
    
    // Vertical movement
    if (this.cursors.up.isDown || this.keys.W.isDown || this.upPressed) {
      this.player.setVelocityY(-speed)
      moving = true
    } else if (this.cursors.down.isDown || this.keys.S.isDown || this.downPressed) {
      this.player.setVelocityY(speed)
      moving = true
    } else {
      this.player.setVelocityY(0) // Stop immediately when no vertical input
    }
    
    // Enhanced shooting with space key (always available once game starts)
    if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) {
      this.shootEgg()
      this.createMuzzleFlash()
    }
    
    if (!moving) {
      // Reset tint when not moving
      if (!this.player.isTweening) {
        this.player.clearTint()
      }
    }

    // Weapon switching with visual feedback
    if (Phaser.Input.Keyboard.JustDown(this.keys.ONE)) {
      this.currentAmmo = 'blue'
      this.showWeaponChange('BLUE AMMO')
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.TWO)) {
      this.currentAmmo = 'red'
      this.showWeaponChange('RED AMMO')
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.THREE)) {
      this.currentAmmo = 'gold'
      this.showWeaponChange('GOLD AMMO')
    }

    // Performance optimization: cleanup off-screen objects
    this.cleanupOffScreenObjects()
    
    // Update UI every frame to ensure header updates
    this.updateUI()
  }

  setupMobileControls() {
    // Create invisible touch areas for mobile controls
    const width = this.scale.width
    const height = this.scale.height
    
    // Touch areas (invisible buttons for mobile)
    this.leftArea = this.add.rectangle(width * 0.2, height * 0.8, width * 0.3, height * 0.3, 0x000000, 0)
    this.leftArea.setInteractive()
    this.rightArea = this.add.rectangle(width * 0.5, height * 0.8, width * 0.3, height * 0.3, 0x000000, 0)
    this.rightArea.setInteractive()
    this.upArea = this.add.rectangle(width * 0.8, height * 0.6, width * 0.2, height * 0.2, 0x000000, 0)
    this.upArea.setInteractive()
    this.downArea = this.add.rectangle(width * 0.8, height * 0.8, width * 0.2, height * 0.2, 0x000000, 0)
    this.downArea.setInteractive()
    
    // Mobile control variables
    this.leftPressed = false
    this.rightPressed = false
    this.upPressed = false
    this.downPressed = false
    
    // Touch event handlers
    this.leftArea.on('pointerdown', () => { this.leftPressed = true })
    this.leftArea.on('pointerup', () => { this.leftPressed = false })
    this.leftArea.on('pointerout', () => { this.leftPressed = false })
    
    this.rightArea.on('pointerdown', () => { this.rightPressed = true })
    this.rightArea.on('pointerup', () => { this.rightPressed = false })
    this.rightArea.on('pointerout', () => { this.rightPressed = false })
    
    this.upArea.on('pointerdown', () => { this.upPressed = true })
    this.upArea.on('pointerup', () => { this.upPressed = false })
    this.upArea.on('pointerout', () => { this.upPressed = false })
    
    this.downArea.on('pointerdown', () => { this.downPressed = true })
    this.downArea.on('pointerup', () => { this.downPressed = false })
    this.downArea.on('pointerout', () => { this.downPressed = false })
  }

  collectMovingPill(player, pill) {
    // Handle flying pills with points
    if (pill.pointsValue) {
      this.createCollectionEffect(pill.x, pill.y, pill.texture.key)
      this.score += pill.pointsValue
      this.combo = 0 // Reset combo when collecting pills
      this.showFloatingText(pill.x, pill.y, `+${pill.pointsValue}`, pill.texture.key.includes('gold') ? '#ffff00' : pill.texture.key.includes('red') ? '#ff0000' : '#00ffff')
      this.cameras.main.shake(50, 0.01)
      pill.destroy()
      this.updateUI()
      return
    }
    
    // Handle regular moving pills (ammo collection)
    this.createCollectionEffect(pill.x, pill.y, pill.texture.key)
    
    const type = pill.texture.key.split('-')[1]
    const points = type === 'gold' ? 25 : type === 'red' ? 15 : 10
    
    this.ammo[type] += type === 'gold' ? 3 : 8
    this.score += points
    this.combo = 0 // Reset combo when collecting pills
    
    this.showFloatingText(pill.x, pill.y, `+${points}`, '#00ffff')
    this.cameras.main.shake(50, 0.01)
    
    pill.destroy()
    this.updateUI()
  }

  showWeaponChange(weapon) {
    const text = this.add.text(this.scale.width / 2, 100, weapon, {
      fontSize: '20px',
      color: weapon.includes('GOLD') ? '#ffdd00' : weapon.includes('RED') ? '#ff6666' : '#66ddff',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(150)
    
    this.tweens.add({
      targets: text,
      y: 50,
      alpha: 0,
      duration: 1500,
      ease: 'Power2',
      onComplete: () => text.destroy()
    })
  }

  createMuzzleFlash() {
    const flash = this.add.circle(this.player.x + 40, this.player.y, 10, 0x00ffff, 0.9)
    flash.setDepth(50)
    
    this.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 4,
      duration: 300,
      ease: 'Power2',
      onComplete: () => flash.destroy()
    })
  }

  cleanupOffScreenObjects() {
    // Clean up off-screen eggs
    this.eggs.children.each(egg => {
      if (egg.x > this.scale.width + 100) {
        egg.destroy()
      }
    })
    
    // Clean up off-screen arrows
    this.enemies.children.each(enemy => {
      if (enemy.x < -100) {
        enemy.destroy()
      }
    })
    
    // Clean up off-screen flying pills
    this.movingPills.children.each(pill => {
      if (pill.x < -100) {
        pill.destroy()
      }
    })
    
    // Limit floating texts to prevent memory buildup
    if (this.floatingTexts.children.size > 10) {
      const oldestText = this.floatingTexts.getFirstAlive()
      if (oldestText) oldestText.destroy()
    }
  }

  updateUI() {
    // Force update the header with current score and ensure it shows immediately
    const scoreEvent = new CustomEvent('score-update', { detail: this.score })
    const ammoEvent = new CustomEvent('ammo-update', {
      detail: { type: this.currentAmmo, count: this.ammo[this.currentAmmo] }
    })
    const currentAmmoEvent = new CustomEvent('current-ammo-update', { detail: this.currentAmmo })
    
    // Ensure all events are dispatched properly
    setTimeout(() => {
      window.dispatchEvent(scoreEvent)
      window.dispatchEvent(ammoEvent)
      window.dispatchEvent(currentAmmoEvent)
    }, 10)
  }

  startGame() {
    this.gameStarted = true
    this.updateUI()
  }

  shootEgg() {
    if (this.ammo[this.currentAmmo] <= 0) return
    
    this.ammo[this.currentAmmo]--
    this.combo = Math.max(0, this.combo - 1) // Reduce combo when shooting
    
    const count = Math.min(1 + Math.floor(this.score / 50), 3)
    
    for (let i = 0; i < count; i++) {
      const yOffset = (i - (count - 1) / 2) * 15
      const egg = this.eggs.create(this.player.x + 40, this.player.y + yOffset, 'egg')
        
        egg.setScale(0.06) // 60% smaller
        const vel = this.scale.width * 0.6 + this.score * 1.2
        egg.setVelocityX(vel)
        
        // Enhanced visual effects based on ammo type
        if (this.currentAmmo === 'red') {
          egg.setTint(0xff0000)
          // Pulsing effect for red eggs
          this.tweens.add({
            targets: egg,
            alpha: 0.7,
            duration: 150,
            yoyo: true,
            repeat: -1
          })
        } else if (this.currentAmmo === 'gold') {
          egg.setTint(0xffff00)
          egg.setStroke(1, 0xffaa00)
          // Sparkling effect for gold eggs
          this.tweens.add({
            targets: egg,
            tint: 0xffffff,
            duration: 200,
            yoyo: true,
            repeat: -1
          })
        }
      }
    }

  spawnArrow() {
    const y = Phaser.Math.Between(150, this.scale.height - 150)
    const arrow = this.enemies.create(this.scale.width + 50, y, 'arrow')
    
    arrow.setScale(0.05) // 80% smaller
    const arrowSpeedIncrease = 1 + ((this.arrowSpeedLevel - 1) * 0.1) // Very slow progression
    const speed = this.scale.width * 0.1 * arrowSpeedIncrease // EVEN SLOWER ARROWS
    arrow.setVelocityX(-speed)
    arrow.setTint(0xff0000)
    
    // Visual variety
    if (Phaser.Math.Between(1, 4) === 1) {
      arrow.setTint(0xff4444)
      arrow.setScale(0.06)
    }
    
    // Difficulty scaling - very slow progression
    if (this.score > this.wave * 100) { // Much higher threshold
      this.wave++
      this.arrowSpawner.delay = Math.max(2500, 3000 - (this.wave * 30)) // Much slower spawning increase
    }
  }

  hitEnemy(egg, enemy) {
    this.createExplosionEffect(enemy.x, enemy.y)
    
    // Safe destruction with null checks
    if (egg && egg.active) egg.destroy()
    if (enemy && enemy.active) enemy.destroy()
    
    const baseScore = 10
    const comboBonus = this.combo * 5
    this.score += baseScore + comboBonus
    this.combo++
    
    // Spawn rewards based on performance
    if (this.wave >= 2 && Phaser.Math.Between(1, 6) === 1) {
      this.spawnSpecialReward(enemy.x, enemy.y)
    }
    
    // Random pill drops
    if (Phaser.Math.Between(1, 7) === 1) {
      this.spawnStaticPill(enemy.x, enemy.y)
    }
    
    // Screen shake effect
    this.cameras.main.shake(100, 0.02)
    
    // Update UI immediately
    this.updateUI()
    this.showFloatingText(enemy.x, enemy.y, `+${baseScore + comboBonus}`, '#00ff00')
  }

  createExplosionEffect(x, y) {
    const explosion = this.add.circle(x, y, 0, 0xffff00, 0.8)
    explosion.setDepth(30)
    
    this.tweens.add({
      targets: explosion,
      scale: 3,
      alpha: 0,
      duration: 400,
      ease: 'Power2',
      onComplete: () => explosion.destroy()
    })
    
    // Particle burst
    for (let i = 0; i < 6; i++) {
      const particle = this.add.circle(
        x + Phaser.Math.Between(-20, 20),
        y + Phaser.Math.Between(-20, 20),
        Phaser.Math.Between(2, 4),
        0xffff00
      )
      particle.setDepth(25)
      
      this.tweens.add({
        targets: particle,
        x: particle.x + Phaser.Math.Between(-40, 40),
        y: particle.y + Phaser.Math.Between(-40, 40),
        alpha: 0,
        duration: 600,
        ease: 'Power2',
        onComplete: () => particle.destroy()
      })
    }
  }

  spawnSpecialReward(x, y) {
    const types = ['blue', 'red', 'gold']
    const type = types[Phaser.Math.Between(0, types.length - 1)]
    const reward = this.staticPills.create(x, y, `pill-${type}`)
    reward.setScale(0.06) // 60% smaller
    reward.setVelocityY(Phaser.Math.Between(-60, 60))
    
    // Glow effect
    reward.setStroke(2, 0xffffff)
  }

  spawnStaticPill(x, y) {
    const types = ['blue', 'red', 'gold']
    const type = types[Phaser.Math.Between(0, types.length - 1)]
    const pill = this.staticPills.create(x, y, `pill-${type}`)
    pill.setScale(0.06) // 60% smaller
    pill.setVelocityX(Phaser.Math.Between(-40, 40))
  }

  collectStaticPill(player, pill) {
    this.createCollectionEffect(pill.x, pill.y, pill.texture.key)
    
    const type = pill.texture.key.split('-')[1]
    this.ammo[type] += type === 'gold' ? 2 : 5
    
    this.showFloatingText(pill.x, pill.y, '+Ammo', '#ffffff')
    pill.destroy()
    this.updateUI()
  }

  collectReward(player, reward) {
    this.ammo.blue += 10
    this.score += 15
    this.combo += 2
    
    this.createCollectionEffect(reward.x, reward.y, reward.texture.key)
    this.showFloatingText(reward.x, reward.y, '+15', '#ffff00')
    
    reward.destroy()
    this.updateUI()
  }

  createCollectionEffect(x, y, texture) {
    const color = texture.includes('gold') ? 0xffff00 : 
                 texture.includes('red') ? 0xff0000 : 0x00ffff
    
    for (let i = 0; i < 5; i++) {
      const particle = this.add.circle(
        x + Phaser.Math.Between(-15, 15),
        y + Phaser.Math.Between(-15, 15),
        Phaser.Math.Between(1, 3),
        color
      )
      particle.setDepth(40)
      
      this.tweens.add({
        targets: particle,
        x: particle.x + Phaser.Math.Between(-30, 30),
        y: particle.y + Phaser.Math.Between(-30, 30),
        alpha: 0,
        scale: 0,
        duration: 800,
        ease: 'Power2',
        onComplete: () => particle.destroy()
      })
    }
  }

  showFloatingText(x, y, text, color = '#ffffff') {
    const floatingText = this.add.text(x, y, text, {
      fontSize: '18px',
      color: color,
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    }).setOrigin(0.5)
    
    floatingText.setDepth(100)
    this.floatingTexts.add(floatingText)
    
    this.tweens.add({
      targets: floatingText,
      y: y - 40,
      alpha: 0,
      duration: 1500,
      ease: 'Power2',
      onComplete: () => {
        floatingText.destroy()
      }
    })
  }

  gameOver() {
    this.physics.pause()
    
    // Enhanced game over screen
    const overlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0.85)
    overlay.setOrigin(0, 0).setDepth(150)
    
    // Pulsing game over text
    const gameOverText = this.add.text(
      this.scale.width / 2, 
      this.scale.height / 2 - 80, 
      'GAME OVER!', 
      { 
        fontSize: '56px', 
        color: '#ff0000', 
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4
      }
    ).setOrigin(0.5).setDepth(200)
    
    // Pulsing effect
    this.tweens.add({
      targets: gameOverText,
      scaleX: 1.1,
      scaleY: 1.1,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    })
    
    const subtitleText = this.add.text(
      this.scale.width / 2, 
      this.scale.height / 2 - 20, 
      'Arrow killed the chicken!', 
      { 
        fontSize: '24px', 
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5).setDepth(200)
    
    const statsText = this.add.text(
      this.scale.width / 2, 
      this.scale.height / 2 + 30, 
      `Final Score: ${this.score}\nWave Reached: ${this.wave}\nMax Combo: ${this.combo}`, 
      { 
        fontSize: '20px', 
        color: '#00ffff',
        align: 'center',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5).setDepth(200)
    
    const restartText = this.add.text(
      this.scale.width / 2, 
      this.scale.height / 2 + 120, 
      'Press SPACE to restart', 
      { 
        fontSize: '22px', 
        color: '#ffff00',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5).setDepth(200)
    
    // Blinking restart text
    this.tweens.add({
      targets: restartText,
      alpha: 0.3,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    })
    
    // Restart on space press
    this.keys.SPACE.once('down', () => {
      // Clean up UI elements
      overlay.destroy()
      gameOverText.destroy()
      subtitleText.destroy()
      statsText.destroy()
      restartText.destroy()
      this.scene.restart()
    })
  }
}