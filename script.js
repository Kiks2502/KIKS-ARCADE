document.addEventListener("DOMContentLoaded", () => {

    // --- 1. CORE SPLASH SCREEN LOGIC (PRIORITY #1) ---
    const insertCoinText = document.getElementById("insert-coin-text");
    const startBtn = document.getElementById("start-btn");
    const splashScreen = document.getElementById("splash-screen");
    const mainContent = document.getElementById("main-content");
    const bgMusic = document.getElementById("bg-music");

    // Clear any hidden classes initially to be safe
    if (splashScreen) splashScreen.classList.remove("hidden");
    
    // Auto-show Press Start
    const creditCount = document.getElementById("credit-count");
    setTimeout(() => {
        if (insertCoinText) insertCoinText.classList.add("hidden");
        if (startBtn) startBtn.classList.remove("hidden");
        if (creditCount) creditCount.innerText = "1";
    }, 3000);

    // Start Game Function
    function startGame() {
        if (startBtn) startBtn.classList.add("blink-fast");
        if (bgMusic) bgMusic.play().catch(e => console.log("Audio blocked"));

        setTimeout(() => {
            if (splashScreen) splashScreen.style.display = "none";
            if (mainContent) mainContent.classList.remove("hidden");
            
            // Trigger secondary effects safely
            try { startCountdown(); } catch(e) {}
            try { if (typeof triggerGlitch === 'function') triggerGlitch(); } catch(e) {}
            try { 
                const dialogueLines = document.querySelectorAll('.dialogue-box p');
                dialogueLines.forEach((p, index) => {
                    setTimeout(() => typeEffect(p, 30), 500 + (index * 1000));
                });
            } catch(e) {}
        }, 1000);
    }

    if (startBtn) startBtn.onclick = startGame;
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Enter' || e.code === 'Space') startGame();
    });

    // --- 2. STARFIELD & ASTEROIDS BACKGROUND ---
    const canvas = document.getElementById("star-canvas");
    if (canvas) {
        const ctx = canvas.getContext("2d");
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const stars = [];
        const asteroids = [];
        const particles = [];
        const lasers = [];
        const bugs = [];
        const powerups = [];
        const ship = { 
            x: canvas.width/2, 
            y: canvas.height-120, 
            targetX: canvas.width/2, 
            targetY: canvas.height-120, 
            alive: true, 
            fireCooldown: 0,
            powerTimer: 0,
            invincibleTimer: 0,
            respawnTimer: 0
        };

        function createPowerUp() {
            return { x: Math.random()*canvas.width, y: -50, speed: 2, type: 'spread' };
        }

        function createExplosion(x, y, color) {
            for(let i=0; i<15; i++) {
                particles.push({
                    x, y, 
                    vx: (Math.random()-0.5)*10, 
                    vy: (Math.random()-0.5)*10, 
                    size: Math.random()*5+2, 
                    life: 1.0, 
                    color: color || '#FF0'
                });
            }
        }

        function createBug() {
            const colors = ['#0F0', '#F00', '#08F', '#F0F'];
            return {
                x: Math.random() > 0.5 ? -50 : canvas.width + 50,
                y: Math.random() * canvas.height * 0.7,
                vx: 0, vy: 0,
                speed: Math.random() * 2 + 1,
                dirX: Math.random() > 0.5 ? 1 : -1,
                size: 12,
                color: colors[Math.floor(Math.random() * colors.length)],
                behavior: Math.random() < 0.4 ? 'swarm' : 'random', // 40% are attackers
                offset: Math.random() * Math.PI * 2 // for sine wave
            };
        }
        for(let i=0; i<8; i++) bugs.push(createBug());

        // Initialize background elements...
        let lastPowerUpSpawn = Date.now();
        let powerUpInterval = 20000 + Math.random() * 10000; // 20-30s

        function createAsteroid(x, y, size) {
            return {
                x: x !== undefined ? x : Math.random() * canvas.width,
                y: y !== undefined ? y : Math.random() * canvas.height,
                vx: (Math.random() - 0.5) * 4,
                vy: (Math.random() - 0.5) * 4,
                size: size || 40 + Math.random() * 30,
                rot: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.05
            };
        }
        for(let i=0; i<5; i++) asteroids.push(createAsteroid());

        function update() {
            ctx.fillStyle = "#000";
            ctx.fillRect(0,0,canvas.width, canvas.height);
            
            stars.forEach(s => {
                ctx.fillStyle = "#fff";
                ctx.fillRect(s.x, s.y, s.size || 2, s.size || 2);
                s.y += s.speed;
                if(s.y > canvas.height) s.y = 0;
            });

            // --- ELITE SHIP AI ---
            if (ship.alive) {
                // Priority: Powerups then nearest enemy
                let pUp = powerups[0];
                let nearest = null;
                let minDist = Infinity;
                [...bugs, ...asteroids].forEach(e => {
                    let d = Math.hypot(e.x - ship.x, e.y - ship.y);
                    if (d < minDist) { minDist = d; nearest = e; }
                });

                if (pUp) {
                    ship.targetX = pUp.x; ship.targetY = pUp.y;
                } else if (nearest) {
                    ship.targetX = nearest.x;
                    ship.targetY = Math.max(canvas.height*0.5, Math.min(canvas.height-60, nearest.y + 200));
                }
                
                // --- DRIFTY SHIP AI (Momentum Based - Stabilized) ---
                const dx = ship.targetX - ship.x;
                const dy = ship.targetY - ship.y;
                const dist = Math.hypot(dx, dy);
                
                // Acceleration based on distance
                const accel = dist > 100 ? 0.008 : 0.003; 
                ship.vx = (ship.vx || 0) * 0.92 + (dx * accel);
                ship.vy = (ship.vy || 0) * 0.92 + (dy * accel);
                
                ship.x += ship.vx;
                ship.y += ship.vy;

                // Screen Wrap Ship
                if (ship.x < 0) ship.x = canvas.width;
                if (ship.x > canvas.width) ship.x = 0;
                if (ship.y < 0) ship.y = canvas.height;
                if (ship.y > canvas.height) ship.y = 0;

                // Firing logic
                ship.fireCooldown--;
                if (ship.fireCooldown <= 0 && nearest && minDist < 600) {
                    if (ship.powerTimer > 0) {
                        lasers.push({ x: ship.x, y: ship.y - 20, vx: -3, vy: -12 });
                        lasers.push({ x: ship.x, y: ship.y - 20, vx: 0, vy: -12 });
                        lasers.push({ x: ship.x, y: ship.y - 20, vx: 3, vy: -12 });
                        ship.fireCooldown = 15;
                        ship.powerTimer--;
                    } else {
                        lasers.push({ x: ship.x, y: ship.y - 20, vx: (nearest.x-ship.x)*0.1, vy: (nearest.y-ship.y)*0.1 });
                        ship.fireCooldown = 25;
                    }
                }

                if (ship.invincibleTimer > 0) ship.invincibleTimer--;
                drawShip(ctx, ship.x, ship.y, ship.powerTimer > 0, ship.invincibleTimer > 0);
            } else {
                // Respawn logic
                ship.respawnTimer--;
                if (ship.respawnTimer <= 0) {
                    ship.alive = true;
                    ship.invincibleTimer = 300; // 5 seconds @ 60fps
                    ship.x = canvas.width/2;
                    ship.y = canvas.height-120;
                }
            }

            // Powerups (Timed Spawn: 20-30s)
            const now = Date.now();
            if (now - lastPowerUpSpawn > powerUpInterval) {
                powerups.push(createPowerUp());
                lastPowerUpSpawn = now;
                powerUpInterval = 20000 + Math.random() * 10000;
            }
            powerups.forEach((p, pi) => {
                p.y += p.speed;
                // Draw Powerup Icon
                ctx.fillStyle = "#F0F"; ctx.fillRect(p.x-15, p.y-15, 30, 30);
                ctx.fillStyle = "#FFF"; ctx.font = "bold 20px Arial"; ctx.fillText("S", p.x-7, p.y+7);
                
                // Collection
                if (Math.hypot(p.x - ship.x, p.y - ship.y) < 40) {
                    ship.powerTimer = 300; // ~5 seconds
                    powerups.splice(pi, 1);
                }
                if (p.y > canvas.height) powerups.splice(pi, 1);
            });

            // Lasers & Collisions
            lasers.forEach((l, li) => {
                l.x += l.vx || 0; l.y += l.vy || -10;
                ctx.fillStyle = "#0FF"; ctx.fillRect(l.x-2, l.y-5, 4, 10);
                
                // Collision check
                asteroids.forEach((a, ai) => {
                    if (Math.hypot(l.x-a.x, l.y-a.y) < a.size) {
                        createExplosion(a.x, a.y, '#888');
                        screenShake(5, 3);
                        
                        // SPLITTING LOGIC
                        if (a.size > 20) {
                            asteroids.push(createAsteroid(a.x, a.y, a.size / 1.8));
                            asteroids.push(createAsteroid(a.x, a.y, a.size / 1.8));
                        }
                        if (typeof window.addPoints === 'function') window.addPoints();
                        asteroids.splice(ai, 1);
                        lasers.splice(li, 1);
                    }
                });
                bugs.forEach((b, bi) => {
                    if (Math.hypot(l.x-b.x, l.y-b.y) < b.size+8) {
                        createExplosion(b.x, b.y, b.color);
                        screenShake(3, 2); // Bug destruction shake
                        if (typeof window.addPoints === 'function') window.addPoints();
                        bugs[bi] = createBug();
                        lasers.splice(li, 1);
                    }
                });

                if (l.y < -50 || l.y > canvas.height + 50) lasers.splice(li, 1);
            });

            // Particles
            particles.forEach((p, pi) => {
                ctx.fillStyle = p.color; ctx.globalAlpha = p.life;
                ctx.fillRect(p.x, p.y, p.size, p.size);
                p.x += p.vx; p.y += p.vy; p.life -= 0.02;
                if(p.life <= 0) particles.splice(pi, 1);
            });
            ctx.globalAlpha = 1.0;

            // --- SHIP COLLISION (PHYSICS) ---
            if (ship.alive && ship.invincibleTimer <= 0) {
                [...asteroids, ...bugs].forEach(e => {
                    if (Math.hypot(ship.x - e.x, ship.y - e.y) < (e.size || 15) + 10) {
                        createExplosion(ship.x, ship.y, '#0FF'); // Blue ship explosion
                        createExplosion(ship.x, ship.y, '#F00'); // Fire
                        screenShake(20, 8); // Big shake on death
                        ship.alive = false;
                        ship.respawnTimer = 120; // 2 seconds
                        ship.powerTimer = 0; // Lose powerups on death
                    }
                });
            }

            asteroids.forEach((a, ai) => {
                a.y += a.vy || 0;
                a.x += a.vx || 0;
                a.rot += a.rotSpeed;
                drawPixelAsteroid(ctx, a);
                
                // Screen Wrap Asteroids
                if (a.x < -50) a.x = canvas.width + 50;
                if (a.x > canvas.width + 50) a.x = -50;
                if (a.y < -50) a.y = canvas.height + 50;
                if (a.y > canvas.height + 50) a.y = -50;
            });

            // Ensure we always have some asteroids
            if (asteroids.length < 3) asteroids.push(createAsteroid());

            bugs.forEach((b, bi) => {
                drawPixelBug(ctx, b);
                
                if (b.behavior === 'swarm') {
                    // Attack logic: Move towards ship
                    let dx = ship.x - b.x;
                    let dy = ship.y - b.y;
                    let dist = Math.hypot(dx, dy);
                    b.x += (dx / dist) * b.speed * 1.5;
                    b.y += (dy / dist) * b.speed * 1.5;
                } else {
                    // Random logic: Sine wave flight
                    b.x += b.speed * b.dirX;
                    b.y += Math.sin(Date.now() / 500 + b.offset) * 2;
                }

                // Respawn if off screen
                if (b.x > canvas.width + 100 || b.x < -100 || b.y > canvas.height + 100 || b.y < -100) {
                    bugs[bi] = createBug();
                }
            });

            requestAnimationFrame(update);
        }
        update();
    }

    // --- 3. STAGE MAP TRACKING (ROCKET ICON) ---
    try {
        const stages = document.querySelectorAll('.game-stage');
        const mapNodes = document.querySelectorAll('.map-node');
        const playerIcon = document.querySelector('.map-player-icon');

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    mapNodes.forEach(node => {
                        node.classList.remove('active');
                        if (node.getAttribute('href') === `#${id}`) {
                            node.classList.add('active');
                            if (playerIcon) playerIcon.style.top = `${node.offsetTop}px`;
                        }
                    });
                }
            });
        }, { threshold: 0.2 });

        stages.forEach(stage => observer.observe(stage));
    } catch(e) { console.log("Map Error", e); }

    // --- 4. UTILITIES & PROGRESS ---
    function startCountdown() {
        const timer = document.getElementById("countdown-timer");
        let count = 30; // Match the new HTML value
        setInterval(() => { if(count > 0) { count--; if(timer) timer.innerText = count; } }, 1000);
    }

    // Timed Score & Hit Points Logic
    const scoreText = document.getElementById('player-score');
    let currentScore = 0;
    const pointValues = [10, 25, 40, 50, 60, 100, 150, 300, 400, 500];

    window.addPoints = function() {
        const rand = pointValues[Math.floor(Math.random() * pointValues.length)];
        currentScore += rand;
        if (scoreText) scoreText.innerText = currentScore.toString().padStart(6, '0');
    };

    // Passive points every 10 seconds
    setInterval(() => {
        window.addPoints();
        try { if (typeof triggerGlitch === 'function') triggerGlitch(); } catch(e) {}
    }, 10000);

    window.triggerGlitch = function() {
        const overlay = document.querySelector('.glitch-overlay');
        if (overlay) {
            overlay.classList.add('glitch-active');
            setTimeout(() => overlay.classList.remove('glitch-active'), 300);
        }
    };

    function screenShake(duration, intensity) {
        const board = document.getElementById("splash-screen") || document.body;
        const start = Date.now();
        const timer = setInterval(() => {
            const elapsed = Date.now() - start;
            if (elapsed > duration * 16) {
                board.style.transform = 'translate(0, 0)';
                clearInterval(timer);
                return;
            }
            const x = (Math.random() - 0.5) * intensity;
            const y = (Math.random() - 0.5) * intensity;
            board.style.transform = `translate(${x}px, ${y}px)`;
        }, 16);
    }

    // --- 5. PREMIUM GRAPHICS & EFFECTS FUNCTIONS ---
    function drawShip(ctx, x, y, isPowered, isInvincible) {
        if (isInvincible && Math.floor(Date.now() / 100) % 2 === 0) return; // Blink
        
        const s = 4;
        if (isPowered) { // Glow effect when powered up
            ctx.shadowColor = '#F0F'; ctx.shadowBlur = 15;
        }
        ctx.fillStyle = '#00FFFF'; ctx.fillRect(x-s, y-s*4, s*2, s*5); // Main
        ctx.fillStyle = '#0088FF'; ctx.fillRect(x-s*3, y-s, s*2, s*3); ctx.fillRect(x+s, y-s, s*2, s*3);
        ctx.fillStyle = '#FF0000'; ctx.fillRect(x-s*4, y, s, s*2); ctx.fillRect(x+s*3, y, s, s*2);
        ctx.fillStyle = '#FFFF00'; ctx.fillRect(x-s/2, y-s*3, s, s); // Cockpit
        ctx.shadowBlur = 0;

        // Engine Shading
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x-s, y, s*2, s);
        
        const frame = Math.floor(Date.now() / 100);
        const flameLength = (frame % 2 === 0) ? 3 : 6;
        ctx.fillStyle = isPowered ? '#F0F' : '#FF4400'; ctx.fillRect(x-s/2, y+s, s, s*flameLength*0.6);
    }

    function drawPixelBug(ctx, bug) {
        const s = 3;
        const wingOpen = Math.sin(Date.now() / 100) > 0;
        
        ctx.fillStyle = bug.color;
        ctx.fillRect(bug.x-s, bug.y-s*2, s*2, s*4); // Body
        // Legs (6 legs)
        ctx.fillRect(bug.x-s*3, bug.y, s, s); ctx.fillRect(bug.x+s*2, bug.y, s, s);
        ctx.fillRect(bug.x-s*3, bug.y-s*2, s, s); ctx.fillRect(bug.x+s*2, bug.y-s*2, s, s);
        
        // Pulsing Wings
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        if (wingOpen) {
            ctx.fillRect(bug.x-s*5, bug.y-s*3, s*3, s*2); ctx.fillRect(bug.x+s*2, bug.y-s*3, s*3, s*2);
        }
        ctx.fillStyle = '#FFF'; ctx.fillRect(bug.x-s, bug.y-s*3, s/2, s/2); ctx.fillRect(bug.x+s/2, bug.y-s*3, s/2, s/2);
    }

    function drawPixelAsteroid(ctx, a) {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.rot);
        ctx.fillStyle = '#888';
        const s = a.size / 4;
        // Draw a jagged circular-ish shape
        ctx.beginPath();
        ctx.moveTo(-s*2, -s);
        ctx.lineTo(-s, -s*2);
        ctx.lineTo(s, -s*2);
        ctx.lineTo(s*2, -s);
        ctx.lineTo(s*2, s);
        ctx.lineTo(s, s*2);
        ctx.lineTo(-s, s*2);
        ctx.lineTo(-s*2, s);
        ctx.closePath();
        ctx.fill();
        
        // Craters & Shading
        ctx.fillStyle = '#666'; ctx.fillRect(-s/2, -s/2, s/2, s/2); ctx.fillRect(s/2, s/4, s/3, s/3);
        ctx.fillStyle = '#aaa'; ctx.fillRect(-s, -s, s/2, s/2);
        ctx.restore();
    }

    function typeEffect(element, speed) {
        if (!element) return;
        const text = element.textContent;
        element.innerHTML = "";
        element.style.opacity = "1";
        element.style.visibility = "visible";
        let i = 0;
        const timer = setInterval(() => {
            if (i < text.length) {
                element.append(text.charAt(i));
                i++;
            } else { clearInterval(timer); }
        }, speed);
    }
});
