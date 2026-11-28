# Código y Mecánicas de Juego 1: El Ascenso del Fénix

Nivel jugable completo en Canvas que enseña Resiliencia a través de la mecánica de "Rebote Resiliente". Todo autocontenido (sin dependencias externas).

jsx

1
2
3
4
5
6
7
8
9
10
11
12
13
14
15
16
17
18
19
20
21
22
23
24
25
26
27
28
29
30
31
32
33
34
35
36
37
38
39
40
41
42
43
44
45
46
47
48
49
50
51
52
53
54
55
56
57
58
59
60
61
62
63
64
65
66
67
68
69
70
71
72
73
74
75
76
77
78
79
80
81
82
83
84
85
86
87
88
89
90
91
92
93
94
95
96
97
98
99
100
101
102
103
104
105
106
107
108
109
110
111
112
113
114
115
116
117
118
119
120
121
122
123
124
125
126
127
128
129
130
131
132
133
134
135
136
137
138
139
140
141
142
143
144
145
146
147
148
149
150
151
152
153
154
155
156
157
158
159
160
161
162
163
164
165
166
167
168
169
170
171
172
173
174
175
176
177
178
179
180
181
182
183
184
185
186
187
188
189
190
191
192
193
194
195
196
197
198
199
200
201
202
203
204
205
206
207
208
209
210
211
212
213
214
215
216
217
218
219
220
221
222
223
224
225
226
227
228
229
230
231
232
233
234
235
236
237
238
239
240
241
242
243
244
245
246
247
248
249
250
251
252
253
254
255
256
257
258
259
260
261
262
263
264
265
266
267
268
269
270
271
272
273
274
275
276
277
278
279
280
281
282
283
284
285
286
287
288
289
290
291
292
293
294
295
296
297
298
299
300
301
302
303
304
305
306
307
308
309
310
311
312
313
314
315
316
317
318
319
320
321
322
323
324
325
326
327
328
329
330
331
332
333
334
335
336
337
338
339
340
341
342
343
344
345
346
347
348
349
350
351
352
353
354
355
356
357
358
359
360
361
362
363
364
365
366
367
368
369
370
371
372
373
374
375
376
377
378
379
380
381
382
383
384
385
386
387
388
389
390
391
392
393
394
395
396
397
398
399
400
401
402
403
404
405
406
407
408
409
410
411
412
413
414
415
416
417
418
419
420
421
422
423
424
425
426
427
428
429
430
431
432
433
434
435
436
437
438
439
440
441
442
443
444
445
446
447
448
449
450
451
452
453
454
455
456
457
458
459
460
461
462
463
464
465
466
467
468
469
470
471
472
473
474
475
476
477
478
479
480
481
482
483
484
485
486
487
488
489
490
491
492
493
494
495
496
497
498
499
500
501
502
503
504
505
506
507
508
509
510
511
512
513
514
515
516
517
518
519
520
521
522
523
524
525
526
527
528
529
530
531
532
533
534
535
536
537
538
539
540
541
542
543
544
545
546
547
548
549
550
551
552
553
554
555
556
557
558
559
560
561
562
563
564
565
566
567
568
569
570
571
572
573
574
575
576
577
578
579
580
581
582
583
584
585
586
587
588
589
590
591
592
593
594
595
596
597
598
599
600
601
602
603
604
605
606
607
608
609
610
611
612
613
614
615
616
617
618
619
620
621
622
623
624
625
626
627
628
629
630
631
632
633
634
635
636
637
638
639
640
641
642
643
644
645
646
647
648
649
650
651
652
653
654
655
656
657
658
659
660
661
662
663
664
665
666
667
668
669
670
671
672
673
674
675
676
677
678
679
680
681
682
683
684
685
686
687
688
689
690
691
692
693
694
695
696
697
698
699
700
701
702
703
704
705
706
707
708
709
710
711
712
713
714
715
716
717
718
719
720
721
722
723
724
725
726
727
728
729
730
731
732
733
734
735
736
737
738
739
740
741
742
743
744
745
746
747
748
749
750
751
752
753
754
755
756
757
758
759
760
761
762
763
764
765
766
767
768
769
770
771
772
773
774
775
776
777
778
779
780
781
782
783
784
785
786
787
788
789
790
791
792
793
794
795
796
797
798
799
800
801
802
803
804
805
806
807
808
809
810
811
812
813
814
815
816
817
818
819
820
821
822
823
824
825
826
827
828
829
830
831
832
833
import React, { useRef, useEffect, useState, useCallback } from "react";

/* ============================================================
   CONFIGURACIÓN DEL JUEGO (Reglas de Negocio)
   ============================================================ */
const CFG = {
  // Física del Fénix
  CRUISE_VY: 3.2,          // Velocidad de ascenso automático
  MAX_VY: 7,               // Techo de velocidad ascendente normal
  IMPULSE: 5.5,            // Impulso manual (Espacio/Tap) en ascenso
  FALL_GRAVITY: 0.5,       // Gravedad acelerada tras un impacto
  MAX_FALL: -13,           // Velocidad terminal de caída
  LATERAL_MAX: 6.5,        // Velocidad lateral máxima
  LATERAL_LERP: 0.18,      // Suavizado del movimiento lateral

  // ⭐ Mecánica de Resiliencia (CLAVE)
  RES_WINDOW_MS: 300,      // Ventana exacta para el Rebote Resiliente
  RES_MULTIPLIER: 1.5,     // Multiplicador del impulso resiliente
  RES_BASE_IMPULSE: 10,    // Impulso base del rebote (x1.5 = catapulta)

  // Checkpoints
  CHECKPOINT_EVERY: 500,   // Cada 500 unidades de altitud
  CHECKPOINT_HOLD_MS: 1000,// Permanecer 1s sobre él para activarlo

  // Obstáculos
  SPAWN_GAP: 170,          // Distancia vertical media entre obstáculos
  SPIDER_TAPS: 5,          // Taps necesarios para desprenderse de una araña
  SPIDER_PENALTY: 0.5,     // Reducción de impulso por araña adherida
  CRACK_SLOWDOWN: 0.35,    // Factor de ralentización al romper piedra agrietada

  PLAYER_R: 15,            // Radio del núcleo
  WALL_W: 26,              // Grosor visual de las paredes del pozo
  INVULN_MS: 900,          // Invulnerabilidad tras impacto/rebote
};

const QUOTES = [
  "Caer no es el fin: es el impulso para subir más alto. 🔥",
  "El fénix renace de sus cenizas. Tú también.",
  "La fuerza no está en no caer, sino en levantarse.",
  "Cada caída te enseña dónde estaba el obstáculo.",
];

/* ============================================================
   FÁBRICAS DE ENTIDADES (funciones puras y modulares)
   ============================================================ */
const makeBeam = (alt, fieldW) => ({
  type: "beam",
  alt,
  w: 90 + Math.random() * 100,
  h: 22,
  baseX: CFG.WALL_W + Math.random() * (fieldW - 200),
  x: 0,
  moving: Math.random() < 0.45,
  phase: Math.random() * Math.PI * 2,
  speed: 0.6 + Math.random() * 0.9,
  range: 40 + Math.random() * 70,
  hitAt: 0,
});

const makeCrack = (alt, fieldW) => ({
  type: "crack",
  alt,
  w: 70 + Math.random() * 60,
  h: 46,
  x: CFG.WALL_W + Math.random() * (fieldW - 160),
  broken: false,
});

const makeSpider = (alt, canvasW) => ({
  type: "spider",
  alt,
  side: Math.random() < 0.5 ? "left" : "right",
  x: 0, // se calcula al renderizar según la pared
  state: "wall", // wall -> jumping -> attached
  vx: 0,
  vy: 0,
  jumpAlt: 0,
  r: 11,
});

const makeCheckpoint = (alt, canvasW) => ({
  type: "checkpoint",
  alt,
  w: canvasW * 0.5,
  x: canvasW * 0.25,
  active: false,
  holdMs: 0,
});

/* ============================================================
   UTILIDADES
   ============================================================ */
/** Colisión círculo vs rectángulo alineado a ejes */
const circleRect = (cx, cy, r, rx, ry, rw, rh) => {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ============================================================
   COMPONENTE PRINCIPAL
   ============================================================ */
export default function Fortaleza1() {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const rafRef = useRef(0);

  /* ---------- Estado mutable del juego (NO provoca re-renders) ---------- */
  const G = useRef({
    W: 360, H: 640, dpr: 1,
    running: false,
    lastTs: 0,
    hudAccum: 0,

    player: {
      x: 180, alt: 20, vx: 0, vy: CFG.CRUISE_VY,
      state: "ascending", // ascending | falling
      invulnUntil: 0,
    },
    cameraAlt: 0,
    shake: 0,

    // ⭐ Resiliencia
    impactAt: 0,          // timestamp del último impacto
    resWindowOpen: false, // ¿ventana de 300ms activa?
    resBounces: 0,
    falls: 0,
    bestAlt: 0,

    // Mundo
    obstacles: [],
    checkpoints: [],
    nextSpawnAlt: 300,
    nextCheckpointAlt: CFG.CHECKPOINT_EVERY,
    lastCheckpointAlt: 0,

    // Arañas adheridas
    attached: [],
    detachTaps: 0,

    // Entrada
    input: { left: false, right: false, tilt: 0 },

    // Efectos
    particles: [],
    msg: { text: "", until: 0, color: "#ffd166" },
  });

  /* ---------- Estado de React SOLO para el HUD (throttled) ---------- */
  const [hud, setHud] = useState({
    alt: 0, best: 0, checkpoint: 0, falls: 0, bounces: 0,
    resWindow: 0, spiders: 0, taps: 0,
    overCheckpoint: false, message: "", msgColor: "#ffd166",
    state: "ascending",
  });
  const [started, setStarted] = useState(false);
  const [gyro, setGyro] = useState(false);

  /* ============================================================
     MENSAJES DEL HUD
     ============================================================ */
  const say = useCallback((text, ms = 2500, color = "#ffd166") => {
    G.current.msg = { text, until: performance.now() + ms, color };
  }, []);

  /* ============================================================
     ⭐ ACCIÓN DE IMPULSO (Espacio / Tap zona inferior)
     Maneja: rebote resiliente, recuperación, desprender arañas
     e impulso normal — en ese orden de prioridad.
     ============================================================ */
  const handleImpulse = useCallback(() => {
    const g = G.current;
    const p = g.player;
    const now = performance.now();

    // 1) Desprenderse de arañas (taps continuos)
    if (g.attached.length > 0) {
      g.detachTaps++;
      g.shake = Math.max(g.shake, 3);
      if (g.detachTaps >= CFG.SPIDER_TAPS) {
        g.attached.pop();
        g.detachTaps = 0;
        emitBurst(g, p.x, 0, "#8affc1", 14);
        say("¡Araña desprendida! 💪", 1500, "#8affc1");
      }
      if (g.attached.length > 0) return; // sigue atrapado, el tap no impulsa
    }

    const penalty = Math.pow(CFG.SPIDER_PENALTY, g.attached.length);

    if (p.state === "falling") {
      const inWindow = now - g.impactAt <= CFG.RES_WINDOW_MS;
      if (inWindow) {
        // 2) ⭐ REBOTE RESILIENTE: catapulta x1.5
        p.vy = CFG.RES_BASE_IMPULSE * CFG.RES_MULTIPLIER * penalty;
        p.state = "ascending";
        p.invulnUntil = now + CFG.INVULN_MS;
        g.resWindowOpen = false;
        g.resBounces++;
        g.shake = 10;
        emitBurst(g, p.x, 0, "#ffd166", 40);
        emitBurst(g, p.x, 0, "#ff7b00", 25);
        say("🔥 ¡REBOTE RESILIENTE! ¡Más alto que antes!", 2200, "#ffd166");
      } else {
        // 3) Recuperación tardía: te salva, pero sin multiplicador
        p.vy = CFG.CRUISE_VY;
        p.state = "ascending";
        p.invulnUntil = now + CFG.INVULN_MS;
        emitBurst(g, p.x, 0, "#7ec8ff", 12);
        say("Te recuperaste... el rebote perfecto es en 300ms ⏱️", 2000, "#7ec8ff");
      }
      return;
    }

    // 4) Impulso normal en ascenso
    p.vy = Math.min(p.vy + CFG.IMPULSE * penalty, CFG.MAX_VY);
    emitBurst(g, p.x, 0, "#ffb347", 6);
  }, [say]);

  /* ============================================================
     IMPACTO CONTRA VIGA: abre la ventana de resiliencia
     ============================================================ */
  const triggerImpact = (g, now) => {
    const p = g.player;
    if (now < p.invulnUntil) return;
    p.state = "falling";
    p.vy = -2;
    g.impactAt = now;
    g.resWindowOpen = true;
    g.shake = 12;
    emitBurst(g, p.x, 0, "#ff5e5e", 18);
    say("💥 ¡Impacto! ¡Presiona AHORA para el Rebote Resiliente!", 1500, "#ff5e5e");
  };

  /* ============================================================
     PARTÍCULAS (efectos visuales del fénix)
     ============================================================ */
  const emitBurst = (g, x, dyAlt, color, n) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1 + Math.random() * 4;
      g.particles.push({
        x, alt: g.player.alt + dyAlt,
        vx: Math.cos(a) * s, vAlt: Math.sin(a) * s,
        life: 1, decay: 0.02 + Math.random() * 0.03,
        r: 2 + Math.random() * 3, color,
      });
    }
  };

  /* ============================================================
     ACTIVAR CHECKPOINT (botón del HUD o permanencia de 1s)
     ============================================================ */
  const activateCheckpoint = useCallback(() => {
    const g = G.current;
    const cp = g.checkpoints.find(
      (c) => !c.active && Math.abs(g.player.alt - c.alt) < 50 &&
        g.player.x > c.x && g.player.x < c.x + c.w
    );
    if (cp) {
      cp.active = true;
      g.lastCheckpointAlt = cp.alt;
      emitBurst(G.current, g.player.x, 0, "#8affc1", 24);
      say(`✅ Checkpoint guardado en ${Math.round(cp.alt)}m`, 2200, "#8affc1");
    }
  }, [say]);

  /* ============================================================
     GYRO (opcional, requiere permiso en iOS)
     ============================================================ */
  const enableGyro = useCallback(async () => {
    try {
      if (typeof DeviceOrientationEvent !== "undefined" &&
          typeof DeviceOrientationEvent.requestPermission === "function") {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm !== "granted") return;
      }
      window.addEventListener("deviceorientation", (e) => {
        G.current.input.tilt = clamp((e.gamma || 0) / 25, -1, 1);
      });
      setGyro(true);
    } catch { /* dispositivo sin giroscopio */ }
  }, []);

  /* ============================================================
     GAME LOOP + LISTENERS (setup principal)
     ============================================================ */
  useEffect(() => {
    if (!started) return;
    const g = G.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    /* ---- Responsive: ajusta el canvas al contenedor ---- */
    const resize = () => {
      const rect = containerRef.current.getBoundingClientRect();
      g.dpr = Math.min(window.devicePixelRatio || 1, 2);
      g.W = rect.width;
      g.H = rect.height;
      canvas.width = g.W * g.dpr;
      canvas.height = g.H * g.dpr;
      canvas.style.width = `${g.W}px`;
      canvas.style.height = `${g.H}px`;
      ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    /* ---- Teclado ---- */
    const onKeyDown = (e) => {
      if (["ArrowLeft", "a", "A"].includes(e.key)) g.input.left = true;
      if (["ArrowRight", "d", "D"].includes(e.key)) g.input.right = true;
      if (e.code === "Space" && !e.repeat) { e.preventDefault(); handleImpulse(); }
      if (e.key === "Enter") activateCheckpoint();
    };
    const onKeyUp = (e) => {
      if (["ArrowLeft", "a", "A"].includes(e.key)) g.input.left = false;
      if (["ArrowRight", "d", "D"].includes(e.key)) g.input.right = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    /* ---- Táctil: zona inferior del canvas = impulso ---- */
    const onTouch = (e) => {
      const rect = canvas.getBoundingClientRect();
      for (const t of e.changedTouches) {
        const y = t.clientY - rect.top;
        if (y > rect.height * 0.55) handleImpulse();
      }
    };
    canvas.addEventListener("touchstart", onTouch, { passive: true });

    /* ============================================================
       UPDATE — lógica de simulación (dt normalizado a 60fps)
       ============================================================ */
    const update = (dt, now) => {
      const f = clamp(dt / 16.67, 0.3, 2.5); // factor de frame
      const p = g.player;
      const fieldW = g.W;

      /* -- Cierre de la ventana de resiliencia -- */
      if (g.resWindowOpen && now - g.impactAt > CFG.RES_WINDOW_MS) {
        g.resWindowOpen = false;
      }

      /* -- Movimiento lateral (teclado + botones + tilt) -- */
      const dir = (g.input.right ? 1 : 0) - (g.input.left ? 1 : 0) + g.input.tilt;
      p.vx += (clamp(dir, -1, 1) * CFG.LATERAL_MAX - p.vx) * CFG.LATERAL_LERP * f;
      p.x = clamp(p.x + p.vx * f, CFG.WALL_W + CFG.PLAYER_R, fieldW - CFG.WALL_W - CFG.PLAYER_R);

      /* -- Física vertical según estado -- */
      if (p.state === "ascending") {
        // El ascenso automático converge suavemente a velocidad crucero
        p.vy += (CFG.CRUISE_VY - p.vy) * 0.04 * f;
      } else {
        // Caída acelerada tras el impacto
        p.vy = Math.max(p.vy - CFG.FALL_GRAVITY * f, CFG.MAX_FALL);
      }
      // Penalización de arañas al ascenso
      const spiderDrag = 1 - g.attached.length * 0.18;
      p.alt += p.vy * f * (p.vy > 0 ? spiderDrag : 1);
      g.bestAlt = Math.max(g.bestAlt, p.alt);

      /* -- ⭐ Caída sin rebote: volver al último checkpoint -- */
      if (p.state === "falling" && p.alt <= g.lastCheckpointAlt) {
        p.alt = g.lastCheckpointAlt + 5;
        p.vy = CFG.CRUISE_VY;
        p.state = "ascending";
        p.invulnUntil = now + CFG.INVULN_MS * 1.5;
        g.falls++;
        g.attached = [];
        g.detachTaps = 0;
        g.shake = 8;
        say(QUOTES[g.falls % QUOTES.length], 3000, "#7ec8ff");
      }

      /* -- Cámara con seguimiento suave -- */
      const targetCam = p.alt - g.H * 0.35;
      g.cameraAlt += (targetCam - g.cameraAlt) * 0.1 * f;
      if (g.cameraAlt < 0) g.cameraAlt = 0;

      /* -- Spawning procedural por bandas de altitud -- */
      while (g.nextSpawnAlt < g.cameraAlt + g.H + 200) {
        const roll = Math.random();
        if (roll < 0.5) g.obstacles.push(makeBeam(g.nextSpawnAlt, fieldW));
        else if (roll < 0.75) g.obstacles.push(makeCrack(g.nextSpawnAlt, fieldW));
        else g.obstacles.push(makeSpider(g.nextSpawnAlt, fieldW));
        g.nextSpawnAlt += CFG.SPAWN_GAP + Math.random() * 90;
      }
      while (g.nextCheckpointAlt < g.cameraAlt + g.H + 200) {
        g.checkpoints.push(makeCheckpoint(g.nextCheckpointAlt, fieldW));
        g.nextCheckpointAlt += CFG.CHECKPOINT_EVERY;
      }
      // Limpieza de entidades fuera de pantalla (por debajo)
      g.obstacles = g.obstacles.filter((o) => o.alt > g.cameraAlt - 300);
      g.checkpoints = g.checkpoints.filter((c) => c.alt > g.cameraAlt - 300 || !c.active);

      /* -- Actualizar y colisionar obstáculos -- */
      for (const o of g.obstacles) {
        if (o.type === "beam") {
          o.x = o.moving
            ? o.baseX + Math.sin(now / 1000 * o.speed + o.phase) * o.range
            : o.baseX;
          if (!o.broken &&
              circleRect(p.x, p.alt, CFG.PLAYER_R, o.x, o.alt - o.h / 2, o.w, o.h) &&
              p.state === "ascending") {
            triggerImpact(g, now);
          }
        }
        else if (o.type === "crack" && !o.broken) {
          if (circleRect(p.x, p.alt, CFG.PLAYER_R, o.x, o.alt - o.h / 2, o.w, o.h)) {
            o.broken = true;               // Se rompe y abre camino
            p.vy *= CFG.CRACK_SLOWDOWN;    // Ralentiza, pero no derriba
            g.shake = 5;
            emitBurst(g, p.x, 0, "#b0a08a", 20);
            say("🪨 Piedra rota: te frenó, pero abriste camino.", 1800, "#d9cbb3");
          }
        }
        else if (o.type === "spider") {
          const wallX = o.side === "left" ? CFG.WALL_W + o.r : fieldW - CFG.WALL_W - o.r;
          if (o.state === "wall") {
            o.x = wallX;
            // Salta si el jugador pasa cerca de su altitud
            if (Math.abs(p.alt - o.alt) < 55 && Math.abs(p.x - o.x) < 240) {
              o.state = "jumping";
              o.vx = (p.x - o.x) / 22;
              o.vy = 3;
            }
          } else if (o.state === "jumping") {
            o.x += o.vx * f;
            o.alt += o.vy * f;
            o.vy -= 0.25 * f;
            const dx = p.x - o.x, dy = p.alt - o.alt;
            if (dx * dx + dy * dy < (CFG.PLAYER_R + o.r) ** 2) {
              o.state = "attached";
              g.attached.push(o);
              g.detachTaps = 0;
              g.shake = 6;
              say("🕷️ ¡Araña adherida! ¡TAPS RÁPIDOS para quitártela!", 2500, "#ff9e9e");
            }
            if (o.alt < g.cameraAlt - 50) o.state = "dead";
          }
        }
      }
      g.obstacles = g.obstacles.filter(
        (o) => o.state !== "dead" && !g.attached.includes(o)
      );

      /* -- Checkpoints: activación por permanencia (1s) -- */
      let overCP = false;
      for (const c of g.checkpoints) {
        if (c.active) continue;
        const over = Math.abs(p.alt - c.alt) < 50 && p.x > c.x && p.x < c.x + c.w;
        if (over) {
          overCP = true;
          c.holdMs += dt;
          if (c.holdMs >= CFG.CHECKPOINT_HOLD_MS) {
            c.active = true;
            g.lastCheckpointAlt = c.alt;
            emitBurst(g, p.x, 0, "#8affc1", 24);
            say(`✅ Checkpoint activado: ${Math.round(c.alt)}m`, 2200, "#8affc1");
          }
        } else {
          c.holdMs = 0;
        }
      }

      /* -- Partículas: estela del fénix + burst -- */
      if (Math.random() < 0.6) {
        g.particles.push({
          x: p.x + (Math.random() - 0.5) * 10, alt: p.alt - 12,
          vx: (Math.random() - 0.5), vAlt: -1 - Math.random(),
          life: 1, decay: 0.03, r: 2 + Math.random() * 3,
          color: Math.random() < 0.5 ? "#ffd166" : "#ff7b00",
        });
      }
      for (const pt of g.particles) {
        pt.x += pt.vx * f; pt.alt += pt.vAlt * f; pt.life -= pt.decay * f;
      }
      g.particles = g.particles.filter((pt) => pt.life > 0);

      /* -- Decaimiento de vibración de pantalla -- */
      g.shake *= Math.pow(0.85, f);

      /* -- HUD throttled (cada ~100ms para no saturar React) -- */
      g.hudAccum += dt;
      if (g.hudAccum > 100) {
        g.hudAccum = 0;
        const remaining = g.resWindowOpen
          ? clamp(1 - (now - g.impactAt) / CFG.RES_WINDOW_MS, 0, 1)
          : 0;
        setHud({
          alt: Math.floor(p.alt),
          best: Math.floor(g.bestAlt),
          checkpoint: Math.round(g.lastCheckpointAlt),
          falls: g.falls,
          bounces: g.resBounces,
          resWindow: remaining,
          spiders: g.attached.length,
          taps: g.detachTaps,
          overCheckpoint: overCP,
          message: now < g.msg.until ? g.msg.text : "",
          msgColor: g.msg.color,
          state: p.state,
        });
      }
    };

    /* ============================================================
       RENDER — dibujado del mundo en Canvas
       ============================================================ */
    const toY = (alt) => g.H - (alt - g.cameraAlt); // mundo → pantalla

    const render = (now) => {
      const { W, H } = g;
      const p = g.player;

      // Fondo: pozo oscuro con gradiente
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0b0d1a");
      bg.addColorStop(1, "#1a1226");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Vibración de pantalla (screen shake)
      ctx.save();
      if (g.shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
      }

      // Paredes del pozo con textura procedural
      ctx.fillStyle = "#241d33";
      ctx.fillRect(0, 0, CFG.WALL_W, H);
      ctx.fillRect(W - CFG.WALL_W, 0, CFG.WALL_W, H);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      const brickOffset = (g.cameraAlt % 60);
      for (let y = -brickOffset; y < H; y += 60) {
        ctx.fillRect(4, y, CFG.WALL_W - 8, 3);
        ctx.fillRect(W - CFG.WALL_W + 4, y + 30, CFG.WALL_W - 8, 3);
      }

      // Checkpoints
      for (const c of g.checkpoints) {
        const y = toY(c.alt);
        if (y < -60 || y > H + 60) continue;
        ctx.strokeStyle = c.active ? "#3ddc84" : "rgba(122,200,255,0.5)";
        ctx.lineWidth = 4;
        ctx.setLineDash(c.active ? [] : [10, 8]);
        ctx.beginPath();
        ctx.moveTo(c.x, y);
        ctx.lineTo(c.x + c.w, y);
        ctx.stroke();
        ctx.setLineDash([]);
        // Barra de progreso de activación
        if (!c.active && c.holdMs > 0) {
          ctx.fillStyle = "#8affc1";
          ctx.fillRect(c.x, y + 6, c.w * (c.holdMs / CFG.CHECKPOINT_HOLD_MS), 4);
        }
        ctx.fillStyle = c.active ? "#3ddc84" : "#7ec8ff";
        ctx.font = "11px monospace";
        ctx.fillText(`${Math.round(c.alt)}m ${c.active ? "✓" : ""}`, c.x + 6, y - 8);
      }

      // Obstáculos
      for (const o of g.obstacles) {
        const y = toY(o.alt);
        if (y < -80 || y > H + 80) continue;
        if (o.type === "beam") {
          ctx.fillStyle = "#5a5266";
          ctx.fillRect(o.x, y - o.h / 2, o.w, o.h);
          ctx.fillStyle = "rgba(255,255,255,0.12)";
          ctx.fillRect(o.x, y - o.h / 2, o.w, 4);
        } else if (o.type === "crack" && !o.broken) {
          ctx.fillStyle = "#7a6a55";
          ctx.fillRect(o.x, y - o.h / 2, o.w, o.h);
          ctx.strokeStyle = "#3a3128";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(o.x + o.w * 0.3, y - o.h / 2);
          ctx.lineTo(o.x + o.w * 0.5, y);
          ctx.lineTo(o.x + o.w * 0.35, y + o.h / 2);
          ctx.moveTo(o.x + o.w * 0.7, y - o.h / 2);
          ctx.lineTo(o.x + o.w * 0.6, y + o.h / 2);
          ctx.stroke();
        } else if (o.type === "spider") {
          ctx.fillStyle = "#c94b4b";
          ctx.beginPath();
          ctx.arc(o.x, y, o.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#c94b4b";
          ctx.lineWidth = 2;
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI + 0.4;
            ctx.beginPath();
            ctx.moveTo(o.x, y);
            ctx.lineTo(o.x + Math.cos(a) * o.r * 2, y + Math.sin(a) * o.r * 2);
            ctx.stroke();
          }
        }
      }

      // Partículas (estela y explosiones)
      for (const pt of g.particles) {
        ctx.globalAlpha = pt.life;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, toY(pt.alt), pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // === EL FÉNIX (núcleo de energía con brillo radial) ===
      const py = toY(p.alt);
      const falling = p.state === "falling";
      const glow = ctx.createRadialGradient(p.x, py, 2, p.x, py, CFG.PLAYER_R * 2.6);
      if (falling) {
        glow.addColorStop(0, "#ffffff");
        glow.addColorStop(0.3, "#ff5e5e");
        glow.addColorStop(1, "rgba(255,94,94,0)");
      } else {
        glow.addColorStop(0, "#fff6d5");
        glow.addColorStop(0.3, "#ffd166");
        glow.addColorStop(0.65, "#ff7b00");
        glow.addColorStop(1, "rgba(255,123,0,0)");
      }
      // Parpadeo si es invulnerable
      if (now < p.invulnUntil && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = 0.4;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, py, CFG.PLAYER_R * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Arañas adheridas al núcleo
      g.attached.forEach((s, i) => {
        const a = (i / Math.max(g.attached.length, 1)) * Math.PI * 2 + now / 400;
        ctx.fillStyle = "#c94b4b";
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * CFG.PLAYER_R, py + Math.sin(a) * CFG.PLAYER_R, 8, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    };

    /* ---- Bucle principal ---- */
    const loop = (ts) => {
      const dt = g.lastTs ? Math.min(ts - g.lastTs, 50) : 16.67;
      g.lastTs = ts;
      update(dt, ts);
      render(ts);
      rafRef.current = requestAnimationFrame(loop);
    };
    g.running = true;
    rafRef.current = requestAnimationFrame(loop);
    say("Asciende, Fénix. Esquiva y no temas caer. 🔥", 3500);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("touchstart", onTouch);
    };
  }, [started, handleImpulse, activateCheckpoint, say]);

  /* ============================================================
     ESTILOS (semánticos y elegantes)
     ============================================================ */
  const S = {
    container: {
      position: "relative", width: "100%", height: "100dvh",
      maxWidth: 520, margin: "0 auto", overflow: "hidden",
      background: "#0b0d1a", touchAction: "none", userSelect: "none",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
    },
    canvas: { display: "block", touchAction: "none" },
    hudTop: {
      position: "absolute", top: 10, left: 12, right: 12,
      display: "flex", justifyContent: "space-between",
      color: "#ffd166", fontSize: 13, pointerEvents: "none",
      textShadow: "0 1px 4px #000",
    },
    resBar: {
      position: "absolute", top: 54, left: "10%", width: "80%",
      height: 10, background: "rgba(255,255,255,0.1)",
      borderRadius: 6, overflow: "hidden", pointerEvents: "none",
    },
    resIndicator: (visible) => ({
      position: "absolute", top: 70, width: "100%", textAlign: "center",
      fontWeight: 800, fontSize: 20, letterSpacing: 1,
      color: "#3ddc84", pointerEvents: "none",
      textShadow: "0 0 12px #ffd166, 0 0 24px #ff7b00",
      animation: "fenixBlink 0.15s steps(2) infinite",
      opacity: visible ? 1 : 0, transition: "opacity 0.1s",
    }),
    message: {
      position: "absolute", top: "24%", width: "100%", textAlign: "center",
      fontSize: 15, fontWeight: 600, pointerEvents: "none",
      textShadow: "0 1px 6px #000", padding: "0 20px", boxSizing: "border-box",
    },
    btnLateral: (side) => ({
      position: "absolute", bottom: 90, [side]: 12,
      width: 64, height: 64, borderRadius: "50%",
      background: "rgba(255,209,102,0.12)", border: "2px solid rgba(255,209,102,0.4)",
      color: "#ffd166", fontSize: 26, touchAction: "none",
      display: "flex", alignItems: "center", justifyContent: "center",
    }),
    saveBtn: {
      position: "absolute", bottom: 170, left: "50%", transform: "translateX(-50%)",
      padding: "10px 22px", borderRadius: 24, fontWeight: 700,
      background: "#3ddc84", color: "#08130c", border: "none", fontSize: 14,
    },
    tapHint: {
      position: "absolute", bottom: 14, width: "100%", textAlign: "center",
      color: "rgba(255,255,255,0.35)", fontSize: 11, pointerEvents: "none",
    },
    startScreen: {
      position: "absolute", inset: 0, background: "rgba(11,13,26,0.94)",
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", color: "#eee", textAlign: "center",
      padding: 24, gap: 14, zIndex: 10,
    },
  };

  /* ============================================================
     JSX — Contenedor + Canvas + HUD + Controles táctiles
     ============================================================ */
  return (
    <div ref={containerRef} style={S.container}>
      <style>{`@keyframes fenixBlink { 50% { color: #ffd166; } }`}</style>
      <canvas ref={canvasRef} style={S.canvas} />

      {started && (
        <>
          {/* HUD superior */}
          <div style={S.hudTop}>
            <div>
              🔥 Altitud: <b>{hud.alt}m</b><br />
              🏆 Récord: {hud.best}m
            </div>
            <div style={{ textAlign: "right" }}>
              🚩 Checkpoint: <b>{hud.checkpoint}m</b><br />
              ⬆️ Rebotes: {hud.bounces} · 💧 Caídas: {hud.falls}
            </div>
          </div>

          {/* Barra de la ventana de rebote (300ms) */}
          <div style={S.resBar}>
            <div style={{
              width: `${hud.resWindow * 100}%`, height: "100%",
              background: "linear-gradient(90deg,#3ddc84,#ffd166)",
              transition: "width 0.05s linear",
            }} />
          </div>

          {/* ⭐ Indicador dinámico de Impulso Resiliente */}
          <div style={S.resIndicator(hud.resWindow > 0)}>
            ⚡ ¡IMPULSO RESILIENTE! ⚡
          </div>

          {/* Alerta de araña adherida */}
          {hud.spiders > 0 && (
            <div style={{ ...S.message, top: "34%", color: "#ff9e9e" }}>
              🕷️ ¡TAPS RÁPIDOS! ({hud.taps}/{CFG.SPIDER_TAPS})
            </div>
          )}

          {/* Mensajes contextuales */}
          {hud.message && (
            <div style={{ ...S.message, color: hud.msgColor }}>{hud.message}</div>
          )}

          {/* Botón de guardar checkpoint */}
          {hud.overCheckpoint && (
            <button style={S.saveBtn} onClick={activateCheckpoint}
              onTouchStart={(e) => { e.stopPropagation(); activateCheckpoint(); }}>
              💾 Guardar Checkpoint
            </button>
          )}

          {/* Controles laterales táctiles */}
          <div style={S.btnLateral("left")}
            onTouchStart={(e) => { e.stopPropagation(); G.current.input.left = true; }}
            onTouchEnd={() => { G.current.input.left = false; }}>◀</div>
          <div style={S.btnLateral("right")}
            onTouchStart={(e) => { e.stopPropagation(); G.current.input.right = true; }}
            onTouchEnd={() => { G.current.input.right = false; }}>▶</div>

          <div style={S.tapHint}>
            ⌨️ A/D o ←/→ mover · ESPACIO impulso · ENTER guardar &nbsp;|&nbsp; 📱 Tap zona inferior = impulso
          </div>
        </>
      )}

      {/* Pantalla de inicio con contexto educativo */}
      {!started && (
        <div style={S.startScreen}>
          <h1 style={{ color: "#ffd166", margin: 0 }}>🔥 El Ascenso del Fénix</h1>
          <p style={{ maxWidth: 340, lineHeight: 1.5, fontSize: 14 }}>
            En este pozo aprenderás <b style={{ color: "#3ddc84" }}>RESILIENCIA</b>:
            cuando choques y caigas, tendrás <b>300 milisegundos</b> para renacer.
            Presiona <b>ESPACIO</b> (o toca abajo) en el momento exacto y serás
            catapultado <b style={{ color: "#ffd166" }}>1.5x más alto</b> que antes.
          </p>
          <p style={{ fontSize: 12, opacity: 0.7, maxWidth: 320 }}>
            Activa checkpoints cada 500m permaneciendo 1 segundo sobre ellos.
            Si una araña se te adhiere, ¡taps rápidos para liberarte!
          </p>
          <button onClick={() => setStarted(true)} style={{
            padding: "14px 40px", fontSize: 18, fontWeight: 800, borderRadius: 30,
            background: "linear-gradient(135deg,#ff7b00,#ffd166)",
            border: "none", color: "#1a1226", cursor: "pointer",
          }}>
            🕊️ Comenzar el Ascenso
          </button>
          {!gyro && (
            <button onClick={enableGyro} style={{
              padding: "8px 20px", fontSize: 13, borderRadius: 20,
              background: "transparent", border: "1px solid #7ec8ff",
              color: "#7ec8ff", cursor: "pointer",
            }}>
              📱 Activar Giroscopio (opcional)
            </button>
          )}
        </div>
      )}
    </div>
  );
}


---

🧠 Notas de diseño


| Decisión | Justificación |
|---|---|
| Todo el estado de simulación en useRef | El game loop muta 60 veces/segundo; useState provocaría re-renders catastróficos. React solo re-renderiza el HUD cada ~100ms. |
| Ventana de 300ms + recuperación tardía | Pedagógicamente distingue entre "reaccionar bien" (rebote x1.5, recompensa) y "simplemente sobrevivir" (recuperación plana). El mensaje del HUD refuerza el aprendizaje. |
| Frases rotativas al caer al checkpoint | El fracaso nunca es castigo silencioso: cada caída entrega una reflexión sobre resiliencia. |
| dt normalizado y clampeado | Física estable aunque el dispositivo pierda frames o la pestaña se pause. |
| Coordenadas de mundo (altitud) separadas de pantalla | toY() traduce mundo→píxeles, facilitando cámara suave, spawning infinito y parallax. |

🔧 Cómo extenderlo

- Assets reales: reemplaza los gradientes del render por ctx.drawImage() con spritesheets, sin tocar la lógica.
- Dificultad progresiva: escala SPAWN_GAP y speed de vigas según bestAlt.
- Audio: dispara SFX en triggerImpact y en el rebote resiliente (Web Audio API).
- Persistencia: guarda bestAlt y resBounces en localStorage para métricas educativas.

## 👾 Código del Componente (`Fortaleza1.jsx`)

*(Pega el código JSX/CSS aquí)*

## ⚙️ Refinamientos de Gameplay y Física

*(Añade aquí sugerencias o discusiones sobre la gravedad, el multiplicador de resiliencia de 1.5x, etc.)*
