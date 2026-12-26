import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getTemplanzaCompletedLevels } from "../data/templanzaProgress";
import "../design/templanza.css";

const NIVELES_TEMPLANZA = [
  {
    id: 1,
    titulo: "Semáforo de Impulsos",
    descripcion: "Aprende a frenar a tiempo y dominar tus reacciones inmediatas.",
    icono: "🚦",
    dificultad: "Fácil",
    ruta: "/templanza/1"
  },
  {
    id: 2,
    titulo: "El Bosque del Silencio",
    descripcion: "Atraviesa el bosque con movimientos suaves. ¡Resiste las distracciones!",
    icono: "🌲",
    dificultad: "Pro",
    ruta: "/templanza/3"
  },
  {
    id: 3,
    titulo: "La Cima de la Calma",
    descripcion: "Mantén el equilibrio en la cima resistiendo las ráfagas sin sobre-reaccionar.",
    icono: "🏔️",
    dificultad: "Maestro",
    ruta: "/templanza/4"
  }
];

export default function Templanza() {
  const navigate = useNavigate();
  const [completedLevels, setCompletedLevels] = useState(() =>
    getTemplanzaCompletedLevels()
  );

  useEffect(() => {
    const sync = () => {
      setCompletedLevels(getTemplanzaCompletedLevels());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  return (
    <div className="tmp-menu-container">
      <div className="tmp-menu-header">
        <h1 className="tmp-menu-titulo">La Virtud de la Templanza</h1>
        <p className="tmp-menu-subtitulo">Domina tus impulsos, construye tu camino.</p>
      </div>

      <div className="tmp-niveles-grid">
        {NIVELES_TEMPLANZA.map((nivel) => {
          const isDone = completedLevels.includes(nivel.id);
          return (
            <div
              key={nivel.id}
              className={`tmp-nivel-card ${nivel.bloqueado ? "bloqueado" : ""} ${isDone ? "completado" : ""}`}
              onClick={() => !nivel.bloqueado && navigate(nivel.ruta)}
            >
              <div className="tmp-nivel-icono">{nivel.icono}</div>
              <div className="tmp-nivel-info">
                <h3>Nivel {nivel.id}: {nivel.titulo}</h3>
                <p>{nivel.descripcion}</p>
                <div className="tmp-nivel-footer">
                  <span className="tmp-nivel-diff">Dificultad: {nivel.dificultad}</span>
                  {nivel.bloqueado ? (
                    <span className="tmp-nivel-status">🔒 Bloqueado</span>
                  ) : isDone ? (
                    <span className="tmp-nivel-status">✅ Completado</span>
                  ) : (
                    <span className="tmp-nivel-status">▶️ Jugar</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="tmp-stars-panel"
        aria-label={`Desafíos de Templanza completados: ${completedLevels.length} de 3`}
      >
        <div className="tmp-stars-row">
          {[0, 1, 2].map((index) => {
            const lit = index < completedLevels.length;
            return (
              <span
                key={index}
                className={`tmp-star ${lit ? "tmp-star-lit" : "tmp-star-off"}`}
                aria-hidden="true"
              >
                ★
              </span>
            );
          })}
        </div>
        <span className="tmp-stars-count">
          {completedLevels.length}/3
        </span>
      </div>

      <button className="tmp-btn-volver" onClick={() => navigate("/")}>
        🏠 Volver al Mapa
      </button>
    </div>
  );
}
