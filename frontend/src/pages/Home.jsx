import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Stack, Text } from '../components/ui'
import { DemoModal } from '../components/landing/DemoModal'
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
  const { completo } = usePreferenciasLanding()
  const [demoAbierta, setDemoAbierta] = useState(false)

  useDocumentoLanding(demoAbierta)
  useScrollSuave(completo)

  const abrirDemo = () => setDemoAbierta(true)
  const iniciarSesion = () => navigate('/login')

  return (
    <div className="landing">
      <LandingNav onIniciarSesion={iniciarSesion} />
      <main id="contenido">
        <section className="landing-seccion" id="inicio" tabIndex={-1}>
          <Stack gap={16}>
            <Text variant="title">Athlety</Text>
            <Button variant="soft" onClick={abrirDemo}>Agenda una demo</Button>
          </Stack>
        </section>
      </main>

      <DemoModal isOpen={demoAbierta} onClose={() => setDemoAbierta(false)} />
    </div>
  )
}

export default Home
