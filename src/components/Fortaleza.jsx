import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getFortalezaCompletedLevels } from "../data/fortalezaProgress";
import "../design/fortaleza.css";

const NIVELES_FORTALEZA = [
  {
    id: 1,
    titulo: "El Ascenso del Fénix",
    descripcion: "Resiliencia. Aprende que caer no es el fin, sino el impulso para renacer más fuerte.",
    icono: "🔥",
    dificultad: "Fácil",
    ruta: "/fortaleza/1"
  },
  {
    id: 2,
    titulo: "La Muralla del Vendaval",
    descripcion: "Perseverancia. Mantén el avance constante y resiste la fuerza que intenta empujarte atrás.",
    icono: "🌬️",
    dificultad: "Media",
    ruta: "/fortaleza/2",
    bloqueado: false
  },
  {
    id: 3,
    titulo: "El Abismo de las Sombras",
    descripcion: "Valentía. Enfrenta tus miedos de frente en la cueva oscura para que se disipen.",
    icono: "🕯️",
    dificultad: "Difícil",
    ruta: "/fortaleza/3",
    bloqueado: false
  }
];

export default function Fortaleza() {
  const navigate = useNavigate();
  const [completedLevels, setCompletedLevels] = useState(() =>
    getFortalezaCompletedLevels()
  );

  useEffect(() => {
    const sync = () => {
      setCompletedLevels(getFortalezaCompletedLevels());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  return (
    <div className="fort-menu-container">
      <div className="fort-menu-header">
        <h1 className="fort-menu-titulo">La Virtud de la Fortaleza</h1>
        <p className="fort-menu-subtitulo">Resiste con valor, persevera con disciplina, levántate con resiliencia.</p>
      </div>

      <div className="fort-niveles-grid">
        {NIVELES_FORTALEZA.map((nivel) => {
          const isDone = completedLevels.includes(nivel.id);
          return (
            <div
              key={nivel.id}
              className={`fort-nivel-card ${nivel.bloqueado ? "bloqueado" : ""} ${isDone ? "completado" : ""}`}
              onClick={() => !nivel.bloqueado && navigate(nivel.ruta)}
            >
              <div className="fort-nivel-icono">{nivel.icono}</div>
              <div className="fort-nivel-info">
                <h3>Nivel {nivel.id}: {nivel.titulo}</h3>
                <p>{nivel.descripcion}</p>
                <div className="fort-nivel-footer">
                  <span className="fort-nivel-diff">Dificultad: {nivel.dificultad}</span>
                  {nivel.bloqueado ? (
                    <span className="fort-nivel-status">🔒 Bloqueado</span>
                  ) : isDone ? (
                    <span className="fort-nivel-status">✅ Completado</span>
                  ) : (
                    <span className="fort-nivel-status">▶️ Jugar</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="fort-stars-panel"
        aria-label={`Desafíos de Fortaleza completados: ${completedLevels.length} de 3`}
      >
        <div className="fort-stars-row">
          {[0, 1, 2].map((index) => {
            const lit = index < completedLevels.length;
            return (
              <span
                key={index}
                className={`fort-star ${lit ? "fort-star-lit" : "fort-star-off"}`}
                aria-hidden="true"
              >
                ★
              </span>
            );
          })}
        </div>
        <span className="fort-stars-count">
          {completedLevels.length}/3
        </span>
      </div>

      <button className="fort-btn-volver" onClick={() => navigate("/")}>
        🏠 Volver al Mapa
      </button>
    </div>
  );
}
