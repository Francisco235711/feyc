/**
 * Cargador estático de assets reales para Fortaleza 3 (El Abismo de las Sombras).
 * Todos los imports son estáticos para compatibilidad total con Vite / GitHub Pages.
 */

import bgWallSrc from "../assets/fortaleza/Fortaleza 3/fondo pared.jpg";

// Tiles limpios extraídos en src/assets/fortaleza/Fortaleza 3/tiles/
import portalSrc from "../assets/fortaleza/Fortaleza 3/tiles/portal.png";
import balconLeftSrc from "../assets/fortaleza/Fortaleza 3/tiles/balcon_left.png";
import balconMidSrc from "../assets/fortaleza/Fortaleza 3/tiles/balcon_mid.png";
import balconRightSrc from "../assets/fortaleza/Fortaleza 3/tiles/balcon_right.png";
import ladderMidSrc from "../assets/fortaleza/Fortaleza 3/tiles/escalera_mid.png";
import ladderBotSrc from "../assets/fortaleza/Fortaleza 3/tiles/escalera_bot.png";
import floor1Src from "../assets/fortaleza/Fortaleza 3/tiles/tile_floor_1.png";
import floor2Src from "../assets/fortaleza/Fortaleza 3/tiles/tile_floor_2.png";
import floor3Src from "../assets/fortaleza/Fortaleza 3/tiles/tile_floor_3.png";
import wall1Src from "../assets/fortaleza/Fortaleza 3/tiles/tile_wall_1.png";
import wall2Src from "../assets/fortaleza/Fortaleza 3/tiles/tile_wall_2.png";
import wall3Src from "../assets/fortaleza/Fortaleza 3/tiles/tile_wall_3.png";

// Guerrero quieto (4 frames)
import wIdle1 from "../assets/fortaleza/Fortaleza 3/guerrero_quieto/guerrero_quieto_1.png";
import wIdle2 from "../assets/fortaleza/Fortaleza 3/guerrero_quieto/guerrero_quieto_2.png";
import wIdle3 from "../assets/fortaleza/Fortaleza 3/guerrero_quieto/guerrero_quieto_3.png";
import wIdle4 from "../assets/fortaleza/Fortaleza 3/guerrero_quieto/guerrero_quieto_4.png";

// Guerrero caminando (8 frames)
import wWalk1 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_1.png";
import wWalk2 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_2.png";
import wWalk3 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_3.png";
import wWalk4 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_4.png";
import wWalk5 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_5.png";
import wWalk6 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_6.png";
import wWalk7 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_7.png";
import wWalk8 from "../assets/fortaleza/Fortaleza 3/guerrero_caminando/guerrero_caminando_8.png";

// Guerrero escalera (4 frames)
import wClimb1 from "../assets/fortaleza/Fortaleza 3/guerrero_escalera/guerrero_escalera_1.png";
import wClimb2 from "../assets/fortaleza/Fortaleza 3/guerrero_escalera/guerrero_escalera_2.png";
import wClimb3 from "../assets/fortaleza/Fortaleza 3/guerrero_escalera/guerrero_escalera_3.png";
import wClimb4 from "../assets/fortaleza/Fortaleza 3/guerrero_escalera/guerrero_escalera_4.png";

// Guerrero caída (6 frames)
import wFall1 from "../assets/fortaleza/Fortaleza 3/guerrero_caida/guerrero_caida_1.png";
import wFall2 from "../assets/fortaleza/Fortaleza 3/guerrero_caida/guerrero_caida_2.png";
import wFall3 from "../assets/fortaleza/Fortaleza 3/guerrero_caida/guerrero_caida_3.png";
import wFall4 from "../assets/fortaleza/Fortaleza 3/guerrero_caida/guerrero_caida_4.png";
import wFall5 from "../assets/fortaleza/Fortaleza 3/guerrero_caida/guerrero_caida_5.png";
import wFall6 from "../assets/fortaleza/Fortaleza 3/guerrero_caida/guerrero_caida_6.png";

// Espectro acechando (6 frames)
import sStalk1 from "../assets/fortaleza/Fortaleza 3/espectro_acechando/espectro_acechando_1.png";
import sStalk2 from "../assets/fortaleza/Fortaleza 3/espectro_acechando/espectro_acechando_2.png";
import sStalk3 from "../assets/fortaleza/Fortaleza 3/espectro_acechando/espectro_acechando_3.png";
import sStalk4 from "../assets/fortaleza/Fortaleza 3/espectro_acechando/espectro_acechando_4.png";
import sStalk5 from "../assets/fortaleza/Fortaleza 3/espectro_acechando/espectro_acechando_5.png";
import sStalk6 from "../assets/fortaleza/Fortaleza 3/espectro_acechando/espectro_acechando_6.png";

// Espectro desvanecimiento (4 frames)
import sVanish1 from "../assets/fortaleza/Fortaleza 3/espectro_desvanecimiento/espectro_desvanecimiento_1.png";
import sVanish2 from "../assets/fortaleza/Fortaleza 3/espectro_desvanecimiento/espectro_desvanecimiento_2.png";
import sVanish3 from "../assets/fortaleza/Fortaleza 3/espectro_desvanecimiento/espectro_desvanecimiento_3.png";
import sVanish4 from "../assets/fortaleza/Fortaleza 3/espectro_desvanecimiento/espectro_desvanecimiento_4.png";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok && img.naturalWidth > 0 ? img : null);
    };
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      done(true);
    }
  });
}

let cachedPromise = null;

export function loadFortaleza3Assets() {
  if (cachedPromise) return cachedPromise;

  cachedPromise = Promise.all([
    loadImage(bgWallSrc),
    loadImage(portalSrc),
    Promise.all([loadImage(floor1Src), loadImage(floor2Src), loadImage(floor3Src)]),
    Promise.all([loadImage(wall1Src), loadImage(wall2Src), loadImage(wall3Src)]),
    loadImage(balconLeftSrc),
    loadImage(balconMidSrc),
    loadImage(balconRightSrc),
    loadImage(ladderMidSrc),
    loadImage(ladderBotSrc),
    Promise.all([wIdle1, wIdle2, wIdle3, wIdle4].map(loadImage)),
    Promise.all([wWalk1, wWalk2, wWalk3, wWalk4, wWalk5, wWalk6, wWalk7, wWalk8].map(loadImage)),
    Promise.all([wClimb1, wClimb2, wClimb3, wClimb4].map(loadImage)),
    Promise.all([wFall1, wFall2, wFall3, wFall4, wFall5, wFall6].map(loadImage)),
    Promise.all([sStalk1, sStalk2, sStalk3, sStalk4, sStalk5, sStalk6].map(loadImage)),
    Promise.all([sVanish1, sVanish2, sVanish3, sVanish4].map(loadImage)),
  ]).then(
    ([
      bgWall,
      portal,
      floors,
      walls,
      balconLeft,
      balconMid,
      balconRight,
      ladderMid,
      ladderBot,
      idle,
      walk,
      climb,
      fall,
      stalk,
      vanish,
    ]) => ({
      bgWall,
      portal,
      tiles: {
        floors,
        walls,
        balconLeft,
        balconMid,
        balconRight,
        ladderMid,
        ladderBot,
      },
      warrior: {
        idle,
        walk,
        climb,
        fall,
      },
      shadow: {
        stalk,
        vanish,
      },
    })
  );

  return cachedPromise;
}
