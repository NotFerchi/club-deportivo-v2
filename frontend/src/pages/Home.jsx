import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DemoModal } from '../components/landing/DemoModal'
import { HeroMuseo } from '../components/landing/HeroMuseo'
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

  const iniciarSesion = () => navigate('/login')

  return (
    <div className="landing">
      <LandingNav onIniciarSesion={iniciarSesion} />
      <main id="contenido">
        <HeroMuseo
          reducido={reducido}
          completo={completo}
          onAgendarDemo={() => setDemoAbierta(true)}
          onIniciarSesion={iniciarSesion}
        />
        {/* Pantalla 2 "En la mano": llega en el siguiente commit. Por ahora solo cubre al hero
            (cortina) para poder revisar la dispersión de los objetos. */}
        <section id="experiencia" tabIndex={-1} aria-label="La experiencia del socio" className="landing-seccion landing-cortina landing-provisional" />
      </main>

      <DemoModal isOpen={demoAbierta} onClose={() => setDemoAbierta(false)} />
    </div>
  )
}

export default Home
