import React, { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

// Assets
import ninoSprites from "../assets/templanza/niño_sprites.png";
import bosqueFondoImg from "../assets/templanza/bosque_fondo.jpg";
import troncoImg from "../assets/templanza/tronco.png";
import roca1Img from "../assets/templanza/roca1.png";
import ramasImg from "../assets/templanza/obstaculos ramas.png";
import mariposa1 from "../assets/templanza/mariposa1.png";
import mariposa2 from "../assets/templanza/mariposa2.png";
import mariposa3 from "../assets/templanza/mariposa3.png";
import mariposa4 from "../assets/templanza/mariposa4.png";

export default function Templanza3() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);

  const imagesRef = useRef({});
  const [assetsLoaded, setAssetsLoaded] = useState(false);

  // Jugador y objetivo de Y (target controlado por pointer)
  const playerRef = useRef({ x: 120, y: 200, radius: 15, vy: 0, animFrame: 0, animTimer: 0 });
  const targetYRef = useRef(playerRef.current.y);

  // Obstáculos y mariposas
  const obstaclesRef = useRef([]);
  const butterfliesRef = useRef([]);

  const spawnAccumulatorRef = useRef(0);
  const nextSpawnRef = useRef(1000);

  const butterflyAccumulatorRef = useRef(0);
  const nextButterflySpawnRef = useRef(2000);

  const sizeRef = useRef({ w: 800, h: 450 });

  const animRef = useRef(null);
  const lastTimeRef = useRef(null);

  const lastPointerRef = useRef({ y: null, t: null });
  const lastSerenidadHitRef = useRef(0);

  const [serenidad, setSerenidad] = useState(100);
  const [gameOver, setGameOver] = useState(false);
  const [gameOverReason, setGameOverReason] = useState("");
  const [win, setWin] = useState(false);
  const [distance, setDistance] = useState(0);

  const DISTANCE_TO_WIN = 20000;

  const SPEED_THRESHOLD = 1.5;
  const SERENIDAD_REDUCTION = 8;
  const SERENIDAD_COOLDOWN = 500;
  const BASE_SCROLL_SPEED = 150;

  const PULL_STRENGTH = 40;
  const INFLUENCE_RADIUS = 150;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function randomBetween(a, b) { return a + Math.random() * (b - a); }

  useEffect(() => {
    let loaded = 0;
    const sources = {
      player: ninoSprites,
      bg: bosqueFondoImg,
      tronco: troncoImg,
      roca1: roca1Img,
      ramas: ramasImg,
      m1: mariposa1,
      m2: mariposa2,
      m3: mariposa3,
      m4: mariposa4
    };
    const total = Object.keys(sources).length;

    for (let key in sources) {
      const img = new Image();
      img.src = sources[key];
      img.onload = () => {
        imagesRef.current[key] = img;
        loaded++;
        if (loaded === total) setAssetsLoaded(true);
      };
      img.onerror = () => {
        console.warn(`Error loading ${sources[key]}`);
        loaded++;
        if (loaded === total) setAssetsLoaded(true);
      };
    }
  }, []);

  function fitCanvasToContainer() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // 1) RESOLUCIÓN INTERNA FIJA (1000x500)
    const w = 1000;
    const h = 500;

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d");
    ctxRef.current = ctx;

    sizeRef.current.w = w;
    sizeRef.current.h = h;

    playerRef.current.y = clamp(playerRef.current.y, 40, h - 40);
    targetYRef.current = clamp(targetYRef.current, 40, h - 40);
  }

  function spawnObstacle() {
    const { w, h } = sizeRef.current;
    const baseX = w + 100;

    // Escoger aleatoriamente entre tronco, roca1 y ramas
    const rand = Math.random();
    let type = 'tronco';
    if (rand > 0.33 && rand <= 0.66) type = 'roca1';
    else if (rand > 0.66) type = 'ramas';

    const img = imagesRef.current[type];
    const imgW = img ? img.width : 50;
    const imgH = img ? img.height : 50;

    // Escala fija reducida (50% del tamaño del archivo)
    const scale = 0.3;
    const ow = imgW * scale;
    const oh = imgH * scale;

    let oy;
    if (type === 'roca1') {
      oy = h - oh; // Siempre en el suelo
    } else if (type === 'ramas') {
      oy = 0; // Siempre colgando de arriba
    } else {
      // Tronco puede aparecer arriba o abajo
      const isTop = Math.random() < 0.5;
      oy = isTop ? 0 : h - oh;
    }

    obstaclesRef.current.push({ type: type, x: baseX, y: oy, w: ow, h: oh, img: img });
  }

  function spawnButterfly() {
    const { w, h } = sizeRef.current;
    butterfliesRef.current.push({
      x: w + 100,
      y: randomBetween(50, h - 50),
      animTimer: 0,
      frame: 1
    });
  }

  function handlePointerMove(e) {
    if (gameOver || win) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    
    // 2) ESCALAR COORDENADA MOUSE A RESOLUCIÓN INTERNA
    const scaleY = sizeRef.current.h / rect.height;
    const y = clamp((e.clientY - rect.top) * scaleY, 0, sizeRef.current.h);

    const now = performance.now();
    const last = lastPointerRef.current;

    if (last.y !== null && last.t !== null) {
      const dy = y - last.y;
      const dt = now - last.t;
      if (dt > 0) {
        const speed = Math.abs(dy) / dt;
        if (speed > SPEED_THRESHOLD) {
          if (now - lastSerenidadHitRef.current > SERENIDAD_COOLDOWN) {
            setSerenidad((s) => {
              const newVal = clamp(s - SERENIDAD_REDUCTION, 0, 100);
              if (newVal <= 0) {
                setGameOver(true);
                setGameOverReason('movimientos');
              }
              return newVal;
            });
            lastSerenidadHitRef.current = now;
          }
        } else {
          if (now - lastSerenidadHitRef.current > 1000) {
            setSerenidad(s => clamp(s + 0.1, 0, 100));
          }
        }
      }
    }

    lastPointerRef.current = { y, t: now };
    targetYRef.current = y;
  }

  useEffect(() => {
    let mounted = true;
    const canvas = canvasRef.current;
    if (!canvas || !assetsLoaded) return;

    fitCanvasToContainer();

    function updateAndDraw(time) {
      if (!mounted) return;
      if (!lastTimeRef.current) lastTimeRef.current = time;
      const dt = Math.min(0.05, (time - lastTimeRef.current) / 1000);
      lastTimeRef.current = time;

      const ctx = ctxRef.current;
      const { w, h } = sizeRef.current;

      if (!gameOver && !win) {
        const player = playerRef.current;
        let targetY = targetYRef.current;

        let butterflyForceY = 0;
        for (let b of butterfliesRef.current) {
          const dx = b.x - player.x;
          const dy = b.y - player.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 40) {
             setGameOver(true);
             setGameOverReason('mariposas');
             setSerenidad(0);
          } else if (dist < INFLUENCE_RADIUS) {
            const force = PULL_STRENGTH * (dy / (dist || 1)) * (1 - dist / INFLUENCE_RADIUS);
            butterflyForceY += force;
          }
        }

        const smoothing = 8;
        const controlVy = (targetY - player.y) * smoothing;
        player.vy = controlVy + butterflyForceY;
        player.y += player.vy * dt;
        player.y = clamp(player.y, player.radius * 2, h - player.radius * 2);

        player.animTimer += dt * 1000;
        if (player.animTimer > 150) {
          player.animFrame = (player.animFrame + 1) % 4;
          player.animTimer = 0;
        }

        const speedModifier = 1 + Math.max(0, (100 - serenidad) / 200);
        const scrollSpeed = BASE_SCROLL_SPEED * speedModifier;

        setDistance(prev => {
          const newDist = prev + scrollSpeed * dt;
          if (newDist >= DISTANCE_TO_WIN) setWin(true);
          return newDist;
        });

        spawnAccumulatorRef.current += dt * 1000;
        if (spawnAccumulatorRef.current >= nextSpawnRef.current) {
          spawnObstacle();
          spawnAccumulatorRef.current = 0;
          nextSpawnRef.current = randomBetween(1500, 3000) / speedModifier;
        }

        const obs = obstaclesRef.current;
        for (let i = obs.length - 1; i >= 0; i--) {
          obs[i].x -= scrollSpeed * dt;

          const pLeft = player.x - player.radius;
          const pRight = player.x + player.radius;
          const pTop = player.y - player.radius;
          const pBottom = player.y + player.radius;

          const padding = 10;
          if (
            pRight > obs[i].x + padding &&
            pLeft < obs[i].x + obs[i].w - padding &&
            pBottom > obs[i].y + padding &&
            pTop < obs[i].y + obs[i].h - padding
          ) {
            setSerenidad(s => {
              const n = clamp(s - 1, 0, 100);
              if (n <= 0) {
                setGameOver(true);
                setGameOverReason('obstaculos');
              }
              return n;
            });
            targetYRef.current = player.y + (player.y > obs[i].y + obs[i].h / 2 ? 50 : -50);
          }

          if (obs[i].x + obs[i].w < -50) obs.splice(i, 1);
        }

        butterflyAccumulatorRef.current += dt * 1000;
        if (butterflyAccumulatorRef.current >= nextButterflySpawnRef.current) {
          spawnButterfly();
          butterflyAccumulatorRef.current = 0;
          nextButterflySpawnRef.current = randomBetween(2000, 4000);
        }

        const butts = butterfliesRef.current;
        for (let i = butts.length - 1; i >= 0; i--) {
          butts[i].x -= (scrollSpeed * 0.8) * dt;
          butts[i].y += Math.sin(time / 200 + butts[i].x) * 2;

          butts[i].animTimer += dt * 1000;
          if (butts[i].animTimer > 100) {
            butts[i].frame = (butts[i].frame % 4) + 1;
            butts[i].animTimer = 0;
          }

          if (butts[i].x + 50 < -50) butts.splice(i, 1);
        }
      }

      ctx.clearRect(0, 0, w, h);

      const bgImg = imagesRef.current.bg;
      if (bgImg) {
        const offset = (distance * 0.2) % w;
        ctx.drawImage(bgImg, -offset, 0, w, h);
        ctx.drawImage(bgImg, w - offset, 0, w, h);
      } else {
        ctx.fillStyle = "#8cd0ff";
        ctx.fillRect(0, 0, w, h);
      }

      for (let o of obstaclesRef.current) {
        if (o.img) {
          ctx.drawImage(o.img, o.x, o.y, o.w, o.h);
        } else {
          ctx.fillStyle = "rgba(0,0,0,0.5)";
          ctx.fillRect(o.x, o.y, o.w, o.h);
        }
      }

      for (let b of butterfliesRef.current) {
        const mImg = imagesRef.current[`m${b.frame}`];
        if (mImg) {
          ctx.drawImage(mImg, b.x, b.y, 40, 40);
        } else {
          ctx.fillStyle = "yellow";
          ctx.beginPath();
          ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const player = playerRef.current;
      const sprImg = imagesRef.current.player;
      if (sprImg) {
        const sw = sprImg.width / 4;
        const sh = sprImg.height / 2;
        const col = (player.animFrame % 3) + 1;
        const row = 0;

        ctx.imageSmoothingEnabled = false;
        const drawSize = 150;
        ctx.drawImage(
          sprImg,
          col * sw, row * sh, sw, sh,
          player.x - drawSize / 2, player.y - drawSize / 2, drawSize, drawSize
        );
      } else {
        ctx.fillStyle = "#FFD166";
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(200, 220, 230, 0.2)";
      ctx.fillRect(0, 0, w, h);

      const pad = 12;
      const barW = 160;
      const barH = 12;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(pad - 3, pad - 3, barW + 6, barH + 6);
      ctx.fillStyle = "#333";
      ctx.fillRect(pad, pad, barW, barH);
      const perc = serenidad / 100;
      const grad = ctx.createLinearGradient(pad, pad, pad + barW, pad);
      grad.addColorStop(0, "#2ee6b6");
      grad.addColorStop(1, "#2ec0ff");
      ctx.fillStyle = grad;
      ctx.fillRect(pad, pad, barW * perc, barH);
      ctx.fillStyle = "#fff";
      ctx.font = "12px 'Press Start 2P', monospace, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText("SERENIDAD", pad + barW + 10, pad + barH / 2);

      ctx.fillText(`Progreso: ${Math.floor((distance / DISTANCE_TO_WIN) * 100)}%`, pad, pad + 30);

      if (gameOver) {
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#ff4444";
        ctx.font = "30px 'Press Start 2P', monospace, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("¡TE DEJASTE LLEVAR!", w / 2, h / 2);
        ctx.fillStyle = "#fff";
        ctx.font = "14px 'Press Start 2P', monospace, sans-serif";
        let msg = "Tus movimientos fueron muy bruscos.";
        if (gameOverReason === 'mariposas') msg = "Te tentaste por las mariposas.";
        if (gameOverReason === 'obstaculos') msg = "Chocaste con un obstáculo.";
        ctx.fillText(msg, w / 2, h / 2 + 40);
      } else if (win) {
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#44ff44";
        ctx.font = "30px 'Press Start 2P', monospace, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("¡BOSQUE SUPERADO!", w / 2, h / 2);
        ctx.fillStyle = "#fff";
        ctx.font = "14px 'Press Start 2P', monospace, sans-serif";
        ctx.fillText("Has demostrado templanza.", w / 2, h / 2 + 40);
      }

      if (!gameOver && !win) {
        animRef.current = requestAnimationFrame(updateAndDraw);
      }
    }

    animRef.current = requestAnimationFrame(updateAndDraw);

    return () => {
      mounted = false;
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [assetsLoaded, serenidad, gameOver, win, distance]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    fitCanvasToContainer();
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("touchmove", (ev) => {
      if (!ev.touches || ev.touches.length === 0) return;
      const touch = ev.touches[0];
      handlePointerMove({ clientY: touch.clientY });
    }, { passive: true });

    function onResize() { fitCanvasToContainer(); }
    window.addEventListener("resize", onResize);

    return () => {
      canvas.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("resize", onResize);
    };
  }, [gameOver, win]);

  return (
    <div className="tmp3-wrapper">
      <button className="tmp1-exit-btn" style={{ position: "absolute", top: "20px", left: "20px", zIndex: 100 }} onClick={() => window.location.href = '/feyc/#/templanza'}>
        ← Salir
      </button>
      <h2 style={{ marginBottom: '20px', color: '#a8d8ea' }}>Nivel 3: El Bosque del Silencio</h2>

      <div ref={containerRef} className="tmp3-canvas-container">
        <canvas
          ref={canvasRef}
          style={{ display: "block", width: "100%", height: "100%", touchAction: "none", cursor: 'ns-resize' }}
        />

        {(gameOver || win) && (
          <div className="tmp3-action-container">
            <button onClick={() => window.location.reload()} style={{ padding: '15px 30px', background: '#44FF44', color: '#000', border: 'none', borderRadius: '8px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer', fontFamily: 'inherit' }}>
              Reintentar
            </button>
            <button onClick={() => navigate("/templanza")} style={{ padding: '15px 30px', background: '#e94560', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer', fontFamily: 'inherit' }}>
              Volver al Menú
            </button>
          </div>
        )}
      </div>
      <p style={{ marginTop: '20px', maxWidth: '800px', textAlign: 'center', lineHeight: '1.6', fontSize: '14px' }}>
        <strong>Reglas:</strong> El personaje avanza solo. Mueve el cursor arriba y abajo para guiarlo.
        ¡Cuidado! Si haces movimientos bruscos, perderás Serenidad.
        Las mariposas intentarán atraerte, ¡resiste la tentación!
      </p>
    </div>
  );
}
