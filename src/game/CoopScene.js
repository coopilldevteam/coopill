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
    this.chickenSpeedMultiplier = 0.8125 // Increased speed by 25% from 0.25
    this.arrowSpeedLevel = 1
    this.chickenSpeedLevel = 1
    this.gameStarted = false
    this.gameOverActive = false // NEW: Track if game over screen is active
    this.objectPools = {
      particles: [],
      floatingTexts: []
    }
  }

  create() {
    // Static background
    const bg = this.add.image(0, 0, 'bg-coop').setOrigin(0, 0)
    bg.setDisplaySize(this.scale.width, this.scale.height)

    // Player with reduced speed
    this.player = this.physics.add.sprite(this.scale.width * 0.2, this.scale.height * 0.5, 'chicken')
    this.player.setScale(0.125).setCollideWorldBounds(true)
    this.player.setDamping(true).setDrag(0.8)
    
    // Animations
    this.createMinimalPlayerAnimations()

    // Physics groups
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

    // Input handling - FIXED: Proper space key handling
    this.cursors = this.input.keyboard.createCursorKeys()
    this.keys = this.input.keyboard.addKeys('W,A,S,D,ONE,TWO,THREE,SPACE')
    
    // FIXED: Proper space key handling for shooting
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    
    // Separate restart key to avoid conflicts
    this.restartKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

    // Ensure gameStarted is set to true when the game begins
    this.events.on('startgame', () => {
      this.gameStarted = true;
    });

    // Spawn moving pills that move randomly
    this.spawnMovingPills()

    // FIXED: Modified flying pills to move randomly instead of across screen
    this.flyingPillsSpawner = this.time.addEvent({
      delay: 4000,
      callback: this.spawnRandomMovingPill, // Changed to spawnRandomMovingPill
      callbackScope: this,
      loop: true
    })

    // Initial pills
    this.spawnInitialPills()

    // Arrow spawning
    this.arrowSpawner = this.time.addEvent({
      delay: 3000,
      callback: this.spawnArrow,
      callbackScope: this,
      loop: true
    })

    // Mobile touch controls
    this.setupMobileControls()
    
    // Game state
    this.gameStarted = false
    this.gameOverActive = false
    
    // Global game start function
    window.startGameInPhaser = () => {
      this.startGame()
    }

    // UI systems
    this.initializeMinimalUISystems()

    console.log('CoopScene started successfully!')
    window.dispatchEvent(new CustomEvent('score-update', { detail: this.score }))
    
    // Start the game automatically
    this.startGame()
  }

  createMinimalPlayerAnimations() {
    this.tweens.add({
      targets: this.player,
      scale: 0.128,
      duration: 2000,
      yoyo: true,
      repeat: -1,
      ease: 'Linear'
    })
  }

  spawnMovingPills() {
    const colors = ['blue', 'red', 'gold']
    
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this.createRandomMovingPill();
      }, i * 1000)
    }
  }

  // NEW: Create a single randomly moving pill
  createRandomMovingPill() {
    const colors = ['blue', 'red', 'gold'];
    const color = colors[Phaser.Math.Between(0, colors.length - 1)];
    
    const x = Phaser.Math.Between(100, this.scale.width - 100);
    const y = Phaser.Math.Between(100, this.scale.height - 100);
    
    const pill = this.movingPills.create(x, y, `pill-${color}`);
    pill.setScale(0.08);
    pill.setCollideWorldBounds(true);
    pill.setBounce(1);
    
    // Random velocity for coming and going motion
    const speed = 80; // Reduced speed for more random movement
    pill.setVelocity(
      Phaser.Math.Between(-speed, speed),
      Phaser.Math.Between(-speed, speed)
    );
    
    // Change direction periodically to create random movement
    this.time.delayedCall(Phaser.Math.Between(1000, 3000), () => {
      if (pill.active) {
        pill.setVelocity(
          Phaser.Math.Between(-speed, speed),
          Phaser.Math.Between(-speed, speed)
        );
      }
    });
  }

  // NEW: Spawn random moving pills (replacement for spawnFlyingPill)
  spawnRandomMovingPill() {
    this.createRandomMovingPill();
  }

  spawnInitialPills() {
    for (let i = 0; i < 4; i++) {
      const x = Phaser.Math.Between(300, this.scale.width - 100)
      const y = Phaser.Math.Between(150, this.scale.height - 150)
      const pill = this.staticPills.create(x, y, 'pill-blue')
      pill.setScale(0.08)
      pill.setVelocityX(Phaser.Math.Between(-40, 40))
    }
  }

  initializeMinimalUISystems() {
    this.floatingTexts = this.add.group()
    this.maxFloatingTexts = 3
    
    this.comboText = this.add.text(0, 0, '', {
      fontSize: '18px',
      color: '#ffaa00',
      fontStyle: 'bold'
    }).setDepth(150)
  }

  update(time, delta) {
    // FIXED: Don't process game inputs if game over screen is active
    if (this.gameOverActive) {
      // Space key restarts the game when game over is active
      if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
        this.restartGame();
      }
      return;
    }

    // FIXED: Space key shooting during gameplay
    if (Phaser.Input.Keyboard.JustDown(this.spaceKey) && this.gameStarted) {
      if (this.ammo[this.currentAmmo] > 0) {
        this.shootEgg();
        this.createMuzzleFlash();
      }
    }

    // Handle space key for restarting or dropping eggs
    if (Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
      if (this.gameOverActive) {
        this.restartGame();
      } else if (this.gameStarted) {
        if (this.ammo[this.currentAmmo] > 0) {
          this.shootEgg();
          this.createMuzzleFlash();
        }
      }
    }

    // Handle double-tap for mobile devices
    this.input.on('pointerdown', (pointer) => {
      if (pointer.getDuration() < 300) { // Double-tap detection
        if (this.gameStarted) {
          if (this.ammo[this.currentAmmo] > 0) {
            this.shootEgg();
            this.createMuzzleFlash();
          }
        }
      }
    });

    // Score-based progression
    const scoreMultiplier = 1 + (this.score * 0.002)
    
    // FIXED: Reduced chicken speed by 50% (using chickenSpeedMultiplier = 0.25)
    const baseSpeed = this.scale.width * 0.4  // Reduced base speed
    const speed = baseSpeed * scoreMultiplier * this.chickenSpeedMultiplier
    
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
      this.player.setVelocityX(0)
    }
    
    // Vertical movement
    if (this.cursors.up.isDown || this.keys.W.isDown || this.upPressed) {
      this.player.setVelocityY(-speed)
      moving = true
    } else if (this.cursors.down.isDown || this.keys.S.isDown || this.downPressed) {
      this.player.setVelocityY(speed)
      moving = true
    } else {
      this.player.setVelocityY(0)
    }
    
    if (!moving) {
      if (!this.player.isTweening) {
        this.player.clearTint()
      }
    }

    // Weapon switching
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

    // Cleanup off-screen objects
    this.cleanupOffScreenObjects()
    
    // Update UI
    this.updateUI()
  }

  playChickenSound() {
    if (this.gameStarted && this.sound) {
      try {
        this.sound.play('chicken', { volume: 0.5 })
      } catch (e) {
        console.warn('Could not play chicken sound:', e)
      }
    }
  }

  setupMobileControls() {
    const width = this.scale.width
    const height = this.scale.height
    
    this.leftArea = this.add.rectangle(width * 0.2, height * 0.8, width * 0.3, height * 0.3, 0x000000, 0)
    this.leftArea.setInteractive()
    this.rightArea = this.add.rectangle(width * 0.5, height * 0.8, width * 0.3, height * 0.3, 0x000000, 0)
    this.rightArea.setInteractive()
    this.upArea = this.add.rectangle(width * 0.8, height * 0.6, width * 0.2, height * 0.2, 0x000000, 0)
    this.upArea.setInteractive()
    this.downArea = this.add.rectangle(width * 0.8, height * 0.8, width * 0.2, height * 0.2, 0x000000, 0)
    this.downArea.setInteractive()
    
    this.leftPressed = false
    this.rightPressed = false
    this.upPressed = false
    this.downPressed = false
    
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
    if (pill.pointsValue) {
      this.createCollectionEffect(pill.x, pill.y, pill.texture.key)
      this.score += pill.pointsValue
      this.combo = 0
      this.showFloatingText(pill.x, pill.y, `+${pill.pointsValue}`, pill.texture.key.includes('gold') ? '#ffff00' : pill.texture.key.includes('red') ? '#ff0000' : '#00ffff')
      this.cameras.main.shake(50, 0.01)
      
      if (this.sound) {
        try {
          this.sound.play('score', { volume: 0.7 })
        } catch (e) {
          console.warn('Could not play score sound:', e)
        }
      }
      
      pill.destroy()
      this.updateUI()
      return
    }
    
    this.createCollectionEffect(pill.x, pill.y, pill.texture.key)
    
    const type = pill.texture.key.split('-')[1]
    const points = type === 'gold' ? 25 : type === 'red' ? 15 : 10

    this.ammo[type] += type === 'gold' ? 3 : 8
    this.score += points
    this.combo = 0
    
    this.showFloatingText(pill.x, pill.y, `+${points}`, '#00ffff')
    this.cameras.main.shake(50, 0.01)
    
    if (this.sound) {
      try {
        this.sound.play('score', { volume: 0.7 })
      } catch (e) {
        console.warn('Could not play score sound:', e)
      }
    }
    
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
    const flash = this.add.circle(this.player.x + 40, this.player.y, 15, 0x00ffff, 0.9)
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
    this.eggs.children.each(egg => {
      if (egg.x > this.scale.width + 100) {
        egg.destroy()
      }
    })
    
    this.enemies.children.each(enemy => {
      if (enemy.x < -100) {
        enemy.destroy()
      }
    })
    
    this.movingPills.children.each(pill => {
      if (pill.x < -100 || pill.x > this.scale.width + 100 || 
          pill.y < -100 || pill.y > this.scale.height + 100) {
        pill.destroy()
      }
    })
    
    if (this.floatingTexts.children.size > 10) {
      const oldestText = this.floatingTexts.getFirstAlive()
      if (oldestText) oldestText.destroy()
    }
  }

  updateUI() {
    const scoreEvent = new CustomEvent('score-update', { detail: this.score })
    const ammoEvent = new CustomEvent('ammo-update', {
      detail: { type: this.currentAmmo, count: this.ammo[this.currentAmmo] }
    })
    const currentAmmoEvent = new CustomEvent('current-ammo-update', { detail: this.currentAmmo })
    
    setTimeout(() => {
      window.dispatchEvent(scoreEvent)
      window.dispatchEvent(ammoEvent)
      window.dispatchEvent(currentAmmoEvent)
    }, 10)
  }

  startGame() {
    this.gameStarted = true
    this.gameOverActive = false
    this.updateUI()
    
    this.chickenTimer = this.time.addEvent({
      delay: 10000,
      callback: this.playChickenSound,
      callbackScope: this,
      loop: true
    })
  }

  shootEgg() {
    if (this.ammo[this.currentAmmo] <= 0) return
    
    this.ammo[this.currentAmmo]--
    this.combo = Math.max(0, this.combo - 1)
    
    if (this.sound) {
      try {
        this.sound.play('shoot', { volume: 0.6 })
      } catch (e) {
        console.warn('Could not play shoot sound:', e)
      }
    }
    
    const count = Math.min(1 + Math.floor(this.score / 50), 3)
    
    for (let i = 0; i < count; i++) {
      const yOffset = (i - (count - 1) / 2) * 15
      const egg = this.eggs.create(this.player.x + 40, this.player.y + yOffset, 'egg')
        
      egg.setScale(0.12)
      const vel = this.scale.width * 1.2 + this.score * 0.02
      egg.setVelocityX(vel)
      
      if (this.currentAmmo === 'red') {
        egg.setTint(0xff0000)
        this.tweens.add({
          targets: egg,
          alpha: 0.7,
          duration: 150,
          yoyo: true,
          repeat: -1
        })
      } else if (this.currentAmmo === 'gold') {
        egg.setTint(0xffff00)
        egg.setStroke(2, 0xffaa00)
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
    
    arrow.setScale(0.08)
    const speed = this.scale.width * 0.2 + (this.score * 0.01)
    arrow.setVelocityX(-speed)
    arrow.setTint(0xff0000)
    
    if (Phaser.Math.Between(1, 4) === 1) {
      arrow.setTint(0xff4444)
      arrow.setScale(0.1)
    }
  }

  hitEnemy(egg, enemy) {
    this.createExplosionEffect(enemy.x, enemy.y)
    
    if (this.sound) {
      try {
        this.sound.play('hit', { volume: 0.8 })
      } catch (e) {
        console.warn('Could not play hit sound:', e)
      }
    }
    
    if (egg && egg.active) egg.destroy()
    if (enemy && enemy.active) enemy.destroy()
    
    const baseScore = 10
    const comboBonus = this.combo * 5
    this.score += baseScore + comboBonus
    this.combo++
    
    if (this.wave >= 2 && Phaser.Math.Between(1, 6) === 1) {
      this.spawnSpecialReward(enemy.x, enemy.y)
    }
    
    if (Phaser.Math.Between(1, 7) === 1) {
      this.spawnStaticPill(enemy.x, enemy.y)
    }
    
    this.cameras.main.shake(100, 0.02)
    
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
    reward.setScale(0.08)
    reward.setVelocityY(Phaser.Math.Between(-60, 60))
    
    reward.setStroke(2, 0xffffff)
  }

  spawnStaticPill(x, y) {
    const types = ['blue', 'red', 'gold']
    const type = types[Phaser.Math.Between(0, types.length - 1)]
    const pill = this.staticPills.create(x, y, `pill-${type}`)
    pill.setScale(0.08)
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

  // NEW: Restart game function
  restartGame() {
    this.scene.restart();
  }

  gameOver() {
    // Don't trigger multiple game over screens
    if (this.gameOverActive) return;
    
    this.gameOverActive = true;
    this.physics.pause()
    
    if (this.chickenTimer) {
      this.chickenTimer.destroy()
    }
    
    if (this.sound) {
      try {
        this.sound.play('over', { volume: 0.8 })
      } catch (e) {
        console.warn('Could not play over sound:', e)
      }
    }
    
    // Enhanced game over screen
    const overlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0.85)
    overlay.setOrigin(0, 0).setDepth(150)
    
    // Game over text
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
    
    // Restart button
    const restartButton = this.add.text(
      this.scale.width / 2, 
      this.scale.height / 2 + 120, 
      'RESTART GAME', 
      { 
        fontSize: '24px', 
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
        backgroundColor: 'rgba(255,255,255,0.15)'
      }
    ).setOrigin(0.5).setDepth(200)
    
    restartButton.setInteractive()
    
    restartButton.on('pointerover', () => {
      restartButton.setStyle({ 
        color: '#00ffff',
        backgroundColor: 'rgba(0,255,255,0.25)',
        stroke: '#00ffff'
      })
      restartButton.setScale(1.1)
      this.tweens.add({
        targets: restartButton,
        alpha: 0.8,
        duration: 200
      })
    })
    
    restartButton.on('pointerout', () => {
      restartButton.setStyle({ 
        color: '#ffffff',
        backgroundColor: 'rgba(255,255,255,0.15)',
        stroke: '#000000'
      })
      restartButton.setScale(1.0)
      this.tweens.add({
        targets: restartButton,
        alpha: 1,
        duration: 200
      })
    })
    
    restartButton.on('pointerdown', () => {
      this.tweens.add({
        targets: restartButton,
        scaleX: 0.95,
        scaleY: 0.95,
        duration: 100,
        yoyo: true,
        onComplete: () => {
          this.cleanupGameOverScreen();
          this.scene.restart();
        }
      })
    })

    // FIXED: Space key restart instruction
    const restartText = this.add.text(
      this.scale.width / 2, 
      this.scale.height / 2 + 180, 
      'Press SPACE to restart', 
      { 
        fontSize: '18px', 
        color: '#ffff00',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5).setDepth(200)
    
    this.tweens.add({
      targets: restartText,
      alpha: 0.3,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    })
    
    // Store references for cleanup
    this.gameOverElements = {
      overlay,
      gameOverText,
      subtitleText,
      statsText,
      restartButton,
      restartText
    };
  }

  // NEW: Cleanup game over screen elements
  cleanupGameOverScreen() {
    if (this.gameOverElements) {
      Object.values(this.gameOverElements).forEach(element => {
        if (element && element.destroy) {
          element.destroy();
        }
      });
      this.gameOverElements = null;
    }
  }
}