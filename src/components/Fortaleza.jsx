import React from "react";
import { useNavigate } from "react-router-dom";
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
    icono: "👤",
    dificultad: "Difícil",
    ruta: "/fortaleza/3",
    bloqueado: true
  },
  {
    id: 4,
    titulo: "La Marcha del Centinela",
    descripcion: "Auto-disciplina. Administra tu energía para correr y descansar estratégicamente hasta la meta.",
    icono: "🛡️",
    dificultad: "Maestro",
    ruta: "/fortaleza/4",
    bloqueado: true
  }
];

export default function Fortaleza() {
  const navigate = useNavigate();

  return (
    <div className="fort-menu-container">
      <div className="fort-menu-header">
        <h1 className="fort-menu-titulo">La Virtud de la Fortaleza</h1>
        <p className="fort-menu-subtitulo">Resiste con valor, persevera con disciplina, levántate con resiliencia.</p>
      </div>

      <div className="fort-niveles-grid">
        {NIVELES_FORTALEZA.map((nivel) => (
          <div 
            key={nivel.id} 
            className={`fort-nivel-card ${nivel.bloqueado ? 'bloqueado' : ''}`}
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
                 ) : (
                   <span className="fort-nivel-status">▶️ Jugar</span>
                 )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <button className="fort-btn-volver" onClick={() => navigate("/")}>
        🏠 Volver al Mapa
      </button>
    </div>
  );
}
