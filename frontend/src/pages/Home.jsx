import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CierreCTA } from '../components/landing/CierreCTA'
import { Cifras } from '../components/landing/Cifras'
import { ComoFunciona } from '../components/landing/ComoFunciona'
import { DemoModal } from '../components/landing/DemoModal'
import { HeroMuseo } from '../components/landing/HeroMuseo'
import { LandingFooter } from '../components/landing/LandingFooter'
import { LandingNav } from '../components/landing/LandingNav'
import { ModulosPorRol } from '../components/landing/ModulosPorRol'
import { ParaClubes } from '../components/landing/ParaClubes'
import { PortalVapor } from '../components/landing/PortalVapor'
import { TelefonoCilindro } from '../components/landing/TelefonoCilindro'
import { PreguntasFrecuentes } from '../components/landing/PreguntasFrecuentes'
import { ObjetoConector, RecorridoContinuo } from '../components/landing/fondo/RecorridoContinuo'
import { usePreferenciasLanding } from '../components/landing/hooks/usePreferenciasLanding'
import { useDocumentoLanding, useScrollSuave } from '../components/landing/scroll/scrollSuave'
import '../components/landing/Landing.css'

/**
 * Landing pública de Athlety (SC-05, M7). Cada sección vive en components/landing/.
 * Versiones: completa (escritorio), ligera (≤ 768 px) y estática (prefers-reduced-motion).
 * De la pantalla 2 en adelante, las secciones van sobre un solo fondo continuo (RecorridoContinuo).
 */
function Home() {
  const navigate = useNavigate()
  const { reducido, movil, completo } = usePreferenciasLanding()
  const [demoAbierta, setDemoAbierta] = useState(false)

  useDocumentoLanding(demoAbierta)
  useScrollSuave(completo)

  const iniciarSesion = () => navigate('/login')

  return (
    <div className="landing">
      <LandingNav onIniciarSesion={iniciarSesion} />
      <main id="contenido">
        <HeroMuseo reducido={reducido} completo={completo} onIniciarSesion={iniciarSesion} />
        <RecorridoContinuo completo={completo}>
          <PortalVapor reducido={reducido} ligero={movil} />
          <TelefonoCilindro completo={completo} reducido={reducido} />
          <ObjetoConector objeto="balon" lado="derecha" />
          <ModulosPorRol completo={completo} />
          <ObjetoConector objeto="raqueta" lado="izquierda" />
          <ComoFunciona />
          <ObjetoConector objeto="tenis" lado="derecha" />
          <Cifras completo={completo} reducido={reducido} />
          <ParaClubes onAgendarDemo={() => setDemoAbierta(true)} />
          <ObjetoConector objeto="gallito" lado="izquierda" />
          <PreguntasFrecuentes />
          <ObjetoConector objeto="tenis" lado="derecha" />
          <CierreCTA
            reducido={reducido}
            ligero={movil}
            onAgendarDemo={() => setDemoAbierta(true)}
            onIniciarSesion={iniciarSesion}
          />
        </RecorridoContinuo>
      </main>
      <LandingFooter />

      <DemoModal isOpen={demoAbierta} onClose={() => setDemoAbierta(false)} />
    </div>
  )
}

export default Home
