import React, { useEffect, useState } from "react";
import { HashRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import MapaVirtudes from "./components/MapaVirtudes";
import HeroesArdientes from "./components/HeroesArdientes";
import ChatbotSabio from "./components/ChatbotSabio";
import BotonFlotanteSabio from "./components/BotonFlotanteSabio";
import BarraProgreso from "./components/BarraProgreso";
import Prudencia from "./components/Prudencia";
import Justicia from "./components/Justicia";
import Fortaleza from "./components/Fortaleza";
import Fortaleza1 from "./components/Fortaleza1";
import Fortaleza2 from "./components/Fortaleza2";
import Fortaleza3 from "./components/Fortaleza3";
import Templanza from "./components/Templanza";
import Templanza1 from "./components/Templanza1";
import Templanza3 from "./components/Templanza3";
import Templanza4 from "./components/Templanza4";
import "./index.css";
import sabioImg from "./assets/sabio1.png";

const MOBILE_GAME_ROUTES = new Set([
  "/fortaleza/1",
  "/fortaleza/2",
  "/fortaleza/3",
  "/justicia",
  "/templanza/1",
  "/templanza/3",
  "/templanza/4",
]);

function AppContent() {
  const [showChatbot, setShowChatbot] = useState(false);
  const location = useLocation();
  const isGameRoute = MOBILE_GAME_ROUTES.has(location.pathname);

  useEffect(() => {
    if (isGameRoute) setShowChatbot(false);
  }, [isGameRoute]);

  return (
    <div className={isGameRoute ? "app-shell app-shell-game" : "app-shell"}>
      <Navbar />
      <BarraProgreso />

      <Routes>
        <Route path="/" element={<MapaVirtudes />} />
        <Route path="/mapa" element={<MapaVirtudes />} />
        <Route path="/heroes" element={<HeroesArdientes />} />
        <Route path="/prudencia" element={<Prudencia />} />
        <Route path="/justicia" element={<Justicia />} />
        <Route path="/fortaleza" element={<Fortaleza />} />
        <Route path="/fortaleza/1" element={<Fortaleza1 />} />
        <Route path="/fortaleza/2" element={<Fortaleza2 />} />
        <Route path="/fortaleza/3" element={<Fortaleza3 />} />
        <Route path="/templanza" element={<Templanza />} />
        <Route path="/templanza/1" element={<Templanza1 />} />
        <Route path="/templanza/3" element={<Templanza3 />} />
        <Route path="/templanza/4" element={<Templanza4 />} />
      </Routes>

      {/* Botón flotante del sabio */}
      <BotonFlotanteSabio onClick={() => setShowChatbot(!showChatbot)} />

      {showChatbot && (
        <div className="chatbot-wrapper">
          <div className="sabio-imagen">
            <img src={sabioImg} alt="El Sabio" />
          </div>

          <div className="chatbot-component-container">
            <ChatbotSabio />
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}