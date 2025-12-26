import { useEffect, useRef, useState } from 'react'

const GAME_WIDTH = 400
const GAME_HEIGHT = 500
const PLAYER_WIDTH = 80
const PLAYER_HEIGHT = 20
const INGREDIENT_SIZE = 40
const INITIAL_GRAVITY = 2
const PLAYER_SPEED = 8
const INITIAL_SPAWN_RATE = 1200

const INGREDIENTS = ['🍰', '🎂', '🧁', '🍪', '🍩', '🍫', '🍬', '🍭']

// Sound effect helpers using Web Audio API
const playSound = (frequency, duration, type = 'sine', volume = 0.3) => {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)()
    const oscillator = audioContext.createOscillator()
    const gainNode = audioContext.createGain()
    
    oscillator.connect(gainNode)
    gainNode.connect(audioContext.destination)
    
    oscillator.frequency.value = frequency
    oscillator.type = type
    
    gainNode.gain.setValueAtTime(volume, audioContext.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration)
    
    oscillator.start(audioContext.currentTime)
    oscillator.stop(audioContext.currentTime + duration)
  } catch (e) {
    // Silently fail if audio not supported
  }
}

const sounds = {
  catch: () => {
    // Cute "ding" sound
    playSound(1200, 0.08, 'sine', 0.25)
    setTimeout(() => playSound(1400, 0.08, 'sine', 0.2), 40)
    setTimeout(() => playSound(1600, 0.1, 'sine', 0.15), 80)
  },
  combo: () => {
    // Exciting combo fanfare
    playSound(1000, 0.1, 'square', 0.2)
    setTimeout(() => playSound(1200, 0.1, 'square', 0.2), 60)
    setTimeout(() => playSound(1400, 0.1, 'square', 0.2), 120)
    setTimeout(() => playSound(1600, 0.15, 'square', 0.25), 180)
    setTimeout(() => playSound(1800, 0.2, 'sine', 0.2), 250)
  },
  gameOver: () => {
    // Sad "aww" descending sound
    playSound(600, 0.15, 'triangle', 0.3)
    setTimeout(() => playSound(500, 0.15, 'triangle', 0.28), 100)
    setTimeout(() => playSound(400, 0.2, 'triangle', 0.25), 200)
    setTimeout(() => playSound(300, 0.25, 'triangle', 0.22), 300)
    setTimeout(() => playSound(250, 0.3, 'sine', 0.2), 400)
  },
  start: () => {
    // Happy start melody
    playSound(600, 0.08, 'square', 0.2)
    setTimeout(() => playSound(800, 0.08, 'square', 0.2), 80)
    setTimeout(() => playSound(1000, 0.12, 'square', 0.25), 160)
    setTimeout(() => playSound(1200, 0.15, 'sine', 0.2), 250)
  },
  highScore: () => {
    // Victory celebration
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        playSound(800 + i * 150, 0.1, 'sine', 0.2)
        playSound(1200 + i * 150, 0.1, 'sine', 0.15)
      }, i * 70)
    }
  }
}

export default function App() {
  const [playerX, setPlayerX] = useState(GAME_WIDTH / 2 - PLAYER_WIDTH / 2)
  const [ingredients, setIngredients] = useState([])
  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('cakeHighScore')
    return saved ? parseInt(saved, 10) : 0
  })
  const [gameOver, setGameOver] = useState(false)
  const [gameStarted, setGameStarted] = useState(false)
  const [combo, setCombo] = useState(0)
  const [particles, setParticles] = useState([])
  const [gravity, setGravity] = useState(INITIAL_GRAVITY)
  const [spawnRate, setSpawnRate] = useState(INITIAL_SPAWN_RATE)
  const keysPressed = useRef({})
  const gameLoopRef = useRef(null)
  const spawnTimerRef = useRef(null)
  const comboTimerRef = useRef(null)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        keysPressed.current[e.key] = true
      }
    }
    const handleKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        keysPressed.current[e.key] = false
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  useEffect(() => {
    if (!gameStarted || gameOver) return

    spawnTimerRef.current = setInterval(() => {
      const newIngredient = {
        id: Date.now() + Math.random(),
        x: Math.random() * (GAME_WIDTH - INGREDIENT_SIZE),
        y: -INGREDIENT_SIZE,
        emoji: INGREDIENTS[Math.floor(Math.random() * INGREDIENTS.length)],
      }
      setIngredients((prev) => [...prev, newIngredient])
    }, spawnRate)

    return () => clearInterval(spawnTimerRef.current)
  }, [gameStarted, gameOver, spawnRate])

  useEffect(() => {
    if (!gameStarted || gameOver) return

    gameLoopRef.current = setInterval(() => {
      // Move player
      setPlayerX((prev) => {
        let next = prev
        if (keysPressed.current['ArrowLeft']) {
          next = Math.max(0, prev - PLAYER_SPEED)
        }
        if (keysPressed.current['ArrowRight']) {
          next = Math.min(GAME_WIDTH - PLAYER_WIDTH, prev + PLAYER_SPEED)
        }
        return next
      })

      // Move ingredients and check collisions
      setIngredients((prev) => {
        const updated = prev.map((ing) => ({
          ...ing,
          y: ing.y + gravity,
        }))

        const stillActive = []
        let caught = false
        let caughtIngredient = null

        for (const ing of updated) {
          if (ing.y + INGREDIENT_SIZE >= GAME_HEIGHT - PLAYER_HEIGHT &&
              ing.y + INGREDIENT_SIZE <= GAME_HEIGHT &&
              ing.x + INGREDIENT_SIZE > playerX &&
              ing.x < playerX + PLAYER_WIDTH) {
            // Caught!
            caught = true
            caughtIngredient = ing
          } else if (ing.y < GAME_HEIGHT) {
            stillActive.push(ing)
          } else {
            // Missed - game over
            setGameOver(true)
            setCombo(0)
            sounds.gameOver()
          }
        }

        if (caught && caughtIngredient) {
          const newCombo = combo + 1
          setCombo(newCombo)
          const multiplier = Math.floor(newCombo / 5) + 1
          const points = 1 * multiplier
          setScore((s) => s + points)

          // Play sound effects
          if (newCombo % 5 === 0 && newCombo > 0) {
            sounds.combo()
          } else {
            sounds.catch()
          }

          // Create particles
          const newParticles = Array.from({ length: 6 }, (_, i) => ({
            id: Date.now() + i,
            x: caughtIngredient.x + INGREDIENT_SIZE / 2,
            y: GAME_HEIGHT - PLAYER_HEIGHT,
            vx: (Math.random() - 0.5) * 8,
            vy: -Math.random() * 6 - 3,
            emoji: ['✨', '⭐', '💫'][Math.floor(Math.random() * 3)],
            life: 30,
          }))
          setParticles((p) => [...p, ...newParticles])

          // Reset combo timer
          if (comboTimerRef.current) clearTimeout(comboTimerRef.current)
          comboTimerRef.current = setTimeout(() => setCombo(0), 2000)
        }

        return stillActive
      })
    }, 1000 / 60)

    return () => clearInterval(gameLoopRef.current)
  }, [gameStarted, gameOver, playerX, gravity, combo])

  // Particle animation
  useEffect(() => {
    if (!gameStarted || gameOver || particles.length === 0) return

    const particleLoop = setInterval(() => {
      setParticles((prev) => 
        prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            vy: p.vy + 0.3, // gravity on particles
            life: p.life - 1,
          }))
          .filter((p) => p.life > 0)
      )
    }, 1000 / 60)

    return () => clearInterval(particleLoop)
  }, [gameStarted, gameOver, particles.length])

  // Difficulty progression
  useEffect(() => {
    if (!gameStarted || gameOver) return

    const difficultyInterval = setInterval(() => {
      setGravity((g) => Math.min(g + 0.1, 4.5))
      setSpawnRate((r) => Math.max(r - 50, 600))
    }, 10000) // Increase difficulty every 10 seconds

    return () => clearInterval(difficultyInterval)
  }, [gameStarted, gameOver])

  function startGame() {
    setPlayerX(GAME_WIDTH / 2 - PLAYER_WIDTH / 2)
    setIngredients([])
    setScore(0)
    setCombo(0)
    setParticles([])
    setGravity(INITIAL_GRAVITY)
    setSpawnRate(INITIAL_SPAWN_RATE)
    setGameOver(false)
    setGameStarted(true)
    sounds.start()
  }

  function resetGame() {
    setGameStarted(false)
    setGameOver(false)
    setScore(0)
    setCombo(0)
    setIngredients([])
    setParticles([])
    setGravity(INITIAL_GRAVITY)
    setSpawnRate(INITIAL_SPAWN_RATE)
  }

  // Update high score
  useEffect(() => {
    if (gameOver && score > highScore) {
      setHighScore(score)
      localStorage.setItem('cakeHighScore', score.toString())
      setTimeout(() => sounds.highScore(), 100)
    }
  }, [gameOver, score, highScore])

  const multiplier = Math.floor(combo / 5) + 1
  const comboText = combo >= 5 ? `${combo}x COMBO!` : combo > 0 ? `${combo} streak` : ''

  return (
    <div className="app">
      <div className="background-cakes">
        <span className="bg-cake cake-1">🧁</span>
        <span className="bg-cake cake-2">🍩</span>
        <span className="bg-cake cake-3">🍪</span>
        <span className="bg-cake cake-4">🍫</span>
      </div>
      <h1>🎂 Cake Catcher</h1>
      <div className="stats">
        <div className="score">Score: {score}</div>
        <div className="high-score">Best: {highScore}</div>
      </div>
      
      {!gameStarted && !gameOver && (
        <div className="start-screen">
          <p>Catch falling cake ingredients with your plate!</p>
          <p>Use ← → arrow keys to move</p>
          <p className="tip">💡 Build combos for bonus points!</p>
          <button className="start-btn" onClick={startGame}>Start Game</button>
        </div>
      )}

      {gameOver && (
        <div className="game-over">
          <h2>Game Over!</h2>
          <p className="final-score">Final Score: {score}</p>
          {score === highScore && score > 0 && (
            <p className="new-record">🏆 New High Score!</p>
          )}
          <button className="reset" onClick={resetGame}>Play Again</button>
        </div>
      )}

      {gameStarted && !gameOver && (
        <div className="game-container">
          {comboText && (
            <div className={`combo-display ${combo >= 5 ? 'active' : ''}`}>
              {comboText}
              {multiplier > 1 && <span className="multiplier"> x{multiplier}</span>}
            </div>
          )}
          <div className="game-area" style={{ width: GAME_WIDTH, height: GAME_HEIGHT }}>
            {ingredients.map((ing) => (
              <div
                key={ing.id}
                className="ingredient"
                style={{
                  left: ing.x,
                  top: ing.y,
                  width: INGREDIENT_SIZE,
                  height: INGREDIENT_SIZE,
                }}
              >
                {ing.emoji}
              </div>
            ))}
            {particles.map((p) => (
              <div
                key={p.id}
                className="particle"
                style={{
                  left: p.x,
                  top: p.y,
                  opacity: p.life / 30,
                }}
              >
                {p.emoji}
              </div>
            ))}
            <div
              className="player"
              style={{
                left: playerX,
                bottom: 0,
                width: PLAYER_WIDTH,
                height: PLAYER_HEIGHT,
              }}
            >
              🍽️
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
