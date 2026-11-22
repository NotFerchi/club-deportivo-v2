import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DemoModal } from '../components/landing/DemoModal'
import { HeroVapor } from '../components/landing/HeroVapor'
import { LandingNav } from '../components/landing/LandingNav'
import { usePreferenciasLanding } from '../components/landing/hooks/usePreferenciasLanding'
import { useDocumentoLanding, useScrollSuave } from '../components/landing/scroll/scrollSuave'
import '../components/landing/Landing.css'

/**
 * Landing pública de Athlety (SC-05, M7). Cada sección vive en components/landing/.
 * Versiones: completa (escritorio), ligera (≤ 768 px) y estática (prefers-reduced-motion).
 */
function Home() {
  const navigate = useNavigate()
  const { reducido, completo } = usePreferenciasLanding()
  const [demoAbierta, setDemoAbierta] = useState(false)

  useDocumentoLanding(demoAbierta)
  useScrollSuave(completo)

  const abrirDemo = () => setDemoAbierta(true)
  const iniciarSesion = () => navigate('/login')

  return (
    <div className="landing">
      <LandingNav onIniciarSesion={iniciarSesion} />
      <main id="contenido">
        <HeroVapor reducido={reducido} completo={completo} onAgendarDemo={abrirDemo} />
      </main>

      <DemoModal isOpen={demoAbierta} onClose={() => setDemoAbierta(false)} />
    </div>
  )
}

export default Home
