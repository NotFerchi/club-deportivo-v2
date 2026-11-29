import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Clock, Plus, Printer, Search, Ticket, User, Users } from 'lucide-react';
import { apiRequest, unwrapList } from '../../../services/api';
import { useNotification } from '../../../context/NotificationContext';
import {
  Alert,
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  SocioPicker,
  Stack,
  Text,
  Textarea
} from '../../../components/ui';
import { CabeceraModal } from './CabeceraModal';
import { brand } from '../../../config/brand';
import './Ludoteca.css';

/*
 * Control de la ludoteca (SC-03 · M5 · O4).
 * Un solo componente para admin, coordinador y recepción (decisión D1): sustituye a
 * admin/Ludoteca.jsx (versión anterior) y a recepcion/ControlLudoteca.jsx.
 * La lógica y los endpoints no cambian: /ludoteca/activos, /ludoteca/entrada,
 * /ludoteca/salida/:id, /ludoteca/historial y /recepcion/socios.
 */

const LUDOTECA_MAX_MIN = 120;
const POR_VENCER_MIN = 90;
const MX_TZ = 'America/Mexico_City';
const AFORO_POR_DEFECTO = 15; // el valor real viene de GET /ludoteca/aforo
const HORAS_GRAFICA = 6;
const ETIQUETAS_OBS = ['Alergias', 'Medicamentos', 'Contacto de emergencia'];

// ── Helpers ───────────────────────────────────────────────────────────────────

// Edad exacta del niño en años (null si la fecha no es válida)
function calcularEdadAnios(fechaNacimiento) {
  if (!fechaNacimiento) return null;
  const nacimiento = new Date(fechaNacimiento);
  if (Number.isNaN(nacimiento.getTime())) return null;
  return (new Date() - nacimiento) / (1000 * 60 * 60 * 24 * 365.25);
}

function formatHora(ts) {
  if (!ts) return '—';
  const fecha = new Date(ts);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: MX_TZ });
}

function formatFechaHora(ts) {
  if (!ts) return '—';
  const fecha = new Date(ts);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: MX_TZ });
}

function horaLimite(horaEntrada) {
  if (!horaEntrada) return '—';
  const d = new Date(new Date(horaEntrada).getTime() + LUDOTECA_MAX_MIN * 60 * 1000);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: MX_TZ });
}

function getMinutosTranscurridos(nino) {
  const minutosServidor = Number(nino.minutos_transcurridos);
  if (Number.isFinite(minutosServidor)) return Math.max(0, Math.floor(minutosServidor));
  const entrada = new Date(nino.hora_entrada);
  if (Number.isNaN(entrada.getTime())) return 0;
  return Math.max(0, Math.round((new Date() - entrada) / (1000 * 60)));
}

function getNombreNino(registro) {
  return registro.nombre_hijo || registro.nombre_nino || '—';
}

function getNombreTutor(registro) {
  return (
    registro.tutor_nombre ||
    registro.socio_nombre ||
    [registro.nombres, registro.apellido_paterno].filter(Boolean).join(' ').trim() ||
    'Sin tutor'
  );
}

// Semáforo de la estancia → variante de Badge del kit
function getEstado(minutos) {
  if (minutos > LUDOTECA_MAX_MIN) return { key: 'excedido', label: 'Excedido', variant: 'danger' };
  if (minutos >= POR_VENCER_MIN) return { key: 'por-vencer', label: 'Por vencer', variant: 'warning' };
  return { key: 'en-tiempo', label: 'En tiempo', variant: 'success' };
}

// "1 h 30 min" / "35 min"
function duracionTexto(min) {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return r === 0 ? `${h} h` : `${h} h ${String(r).padStart(2, '0')} min`;
}

// Hora actual de México como Date "de pared" (comparable con las horas *_local del servidor)
function ahoraMX() {
  return new Date(new Date().toLocaleString('en-US', { timeZone: MX_TZ }));
}

function aDate(valor) {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Niños presentes en cada una de las últimas HORAS_GRAFICA horas (con registros de hoy)
function ocupacionPorHora(registros) {
  const ahora = ahoraMX();
  const horaActual = ahora.getHours();
  const inicioDia = new Date(ahora); inicioDia.setHours(0, 0, 0, 0);
  const horas = [];
  for (let i = HORAS_GRAFICA - 1; i >= 0; i -= 1) {
    const h = horaActual - i;
    if (h >= 0) horas.push(h);
  }
  const datos = horas.map((h) => {
    const ini = new Date(inicioDia); ini.setHours(h);
    const fin = new Date(inicioDia); fin.setHours(h + 1);
    const presentes = registros.filter((r) => {
      const e = aDate(r.hora_entrada_local || r.hora_entrada);
      if (!e) return false;
      const s = aDate(r.hora_salida_local || r.hora_salida) || ahora;
      return e < fin && s > ini;
    }).length;
    return { hora: h, valor: presentes };
  });
  const max = Math.max(0, ...datos.map((d) => d.valor));
  const pico = max > 0 ? datos.find((d) => d.valor === max) : null;
  return { datos, max, pico };
}

function iniciales(nombre) {
  const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  return (partes[0][0] + (partes[1]?.[0] || '')).toUpperCase();
}

const PALETA_AVATAR = ['sky', 'green', 'violet'];

function Paso({ n, titulo, nota }) {
  return (
    <div className="lud-paso">
      <span className="lud-paso__n">{n}</span>
      <h3 className="lud-paso__t">{titulo}{nota && <span className="lud-paso__nota"> ({nota})</span>}</h3>
    </div>
  );
}

// ── Ticket ────────────────────────────────────────────────────────────────────
function TicketModal({ ticket, onClose }) {
  if (!ticket) return null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      hideHeader
      title="Ticket de la ludoteca"
      maxWidth="480px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cerrar</Button>
          <Button onClick={() => window.print()}>
            <Printer size={16} />
            Imprimir
          </Button>
        </>
      }
    >
      <CabeceraModal
        icono={<Ticket size={22} />}
        titulo="Ticket de la ludoteca"
        subtitulo="Entrega este ticket al tutor para recoger al niño."
        onClose={onClose}
      />
      <div id="ticket-imprimible" className="ludoteca-ticket">
        <Stack gap={16}>
          <Stack direction="row" gap={12} align="center">
            <Avatar name={ticket.nombre_hijo} size="lg" />
            <Stack gap={0}>
              <Text variant="caption" muted>Niño</Text>
              <Text variant="subheading">{ticket.nombre_hijo}</Text>
            </Stack>
          </Stack>

          <Stack gap={0}>
            <Text variant="caption" muted>Padre / tutor</Text>
            <Text>{ticket.nombre_padre}</Text>
          </Stack>

          <Stack direction="row" gap={16} grow minChild={140}>
            <Stack gap={0}>
              <Text variant="caption" muted>Hora de entrada</Text>
              <Text variant="subheading">{formatHora(ticket.hora_entrada)}</Text>
            </Stack>
            <Stack gap={0}>
              <Text variant="caption" muted>Hora límite</Text>
              <Text variant="subheading">{horaLimite(ticket.hora_entrada)}</Text>
            </Stack>
          </Stack>

          {ticket.observaciones && (
            <Stack gap={0}>
              <Text variant="caption" muted>Observaciones</Text>
              <Text variant="small">{ticket.observaciones}</Text>
            </Stack>
          )}

          <Alert variant="warning">
            Tiempo máximo de estancia: 2 horas. Pasado este tiempo se aplicará una sanción.
          </Alert>
        </Stack>
      </div>
    </Modal>
  );
}

// ── Registrar entrada ─────────────────────────────────────────────────────────
function ModalRegistroEntrada({ onClose, onExito }) {
  const { toast } = useNotification();
  const [socioPadre, setSocioPadre] = useState(null);
  const [opciones, setOpciones] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [nombreHijo, setNombreHijo] = useState('');
  const [fechaNac, setFechaNac] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  const edad = calcularEdadAnios(fechaNac);
  const edadInfo = useMemo(() => {
    if (edad === null) return null;
    const anios = Math.floor(edad);
    if (edad < 3 || edad > 7) {
      return { valida: false, texto: `No cumple la edad permitida (3–7 años). Tiene ${anios} años.` };
    }
    return { valida: true, texto: `Edad válida: ${anios} años` };
  }, [edad]);

  const puedeEnviar = Boolean(socioPadre && nombreHijo.trim() && fechaNac && edadInfo?.valida);

  const buscarSocios = useCallback(async (termino) => {
    setBuscando(true);
    try {
      const data = await apiRequest(`/recepcion/socios?q=${encodeURIComponent(termino)}`);
      const lista = Array.isArray(data) ? data.slice(0, 8) : [];
      setOpciones(lista.map((s) => ({
        id: s.socio_id,
        nombre: s.nombre_completo,
        numero: s.numero_socio
      })));
    } catch {
      setOpciones([]);
    } finally {
      setBuscando(false);
    }
  }, []);

  const handleSubmit = async () => {
    if (!puedeEnviar) return;
    setError(null);
    setCargando(true);
    try {
      const data = await apiRequest('/ludoteca/entrada', {
        method: 'POST',
        body: JSON.stringify({
          socio_padre_id: socioPadre.id,
          nombre_hijo: nombreHijo.trim(),
          fecha_nacimiento: fechaNac,
          observaciones: observaciones.trim() || null
        })
      });

      toast('Entrada registrada correctamente', 'success');

      if (typeof onExito === 'function') {
        onExito({
          nombre_hijo: data.registro?.nombre_hijo || nombreHijo.trim(),
          nombre_padre: socioPadre.nombre,
          hora_entrada: data.registro?.hora_entrada_local || data.registro?.hora_entrada,
          observaciones: observaciones.trim() || null
        });
      }
    } catch (err) {
      setError(err.message || 'Error al registrar entrada');
      toast(err.message || 'Error al registrar entrada', 'error');
    } finally {
      setCargando(false);
    }
  };

  const agregarEtiqueta = (etiqueta) => {
    setObservaciones((prev) => {
      if (prev.includes(`${etiqueta}:`)) return prev;
      return `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${etiqueta}: `;
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      hideHeader
      title="Registrar entrada"
      maxWidth="620px"
      className="lud-modal"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!puedeEnviar || cargando}>
            <Plus size={16} />
            {cargando ? 'Registrando...' : 'Registrar entrada'}
          </Button>
        </>
      }
    >
      <CabeceraModal
        icono={<User size={22} />}
        titulo="Registrar entrada"
        subtitulo="Completa los datos del menor para iniciar su estancia en la ludoteca."
        onClose={onClose}
      />
      <div className="lud-modal__body">
        <section className="lud-seccion">
          <Paso n={1} titulo="TUTOR (SOCIO)" />
          <SocioPicker
            placeholder="Busca por nombre o número de socio"
            value={socioPadre}
            onChange={setSocioPadre}
            onSearch={buscarSocios}
            options={opciones}
            loading={buscando}
            variant="solid"
            withinDialog
          />
        </section>

        <section className="lud-seccion">
          <Paso n={2} titulo="DATOS DEL NIÑO" />
          <Input
            aria-label="Nombre del niño"
            value={nombreHijo}
            onChange={(e) => setNombreHijo(e.target.value)}
            placeholder="Nombre completo del niño"
          />
          <div className="lud-fila-fecha">
            <Input
              aria-label="Fecha de nacimiento"
              type="date"
              value={fechaNac}
              onChange={(e) => setFechaNac(e.target.value)}
              error={edadInfo && !edadInfo.valida ? edadInfo.texto : false}
              helperText={edadInfo ? undefined : 'Rango de edad permitido: 3 a 7 años'}
            />
            {edadInfo?.valida && <span className="lud-edad">{Math.floor(edad)} años cumplidos</span>}
          </div>
        </section>

        <section className="lud-seccion">
          <Paso n={3} titulo="OBSERVACIONES" nota="opcional" />
          <Textarea
            aria-label="Observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Alergias, condiciones especiales, notas relevantes..."
            rows={2}
          />
          <div className="lud-tags">
            {ETIQUETAS_OBS.map((et) => (
              <button
                key={et}
                type="button"
                className={['lud-tag', observaciones.includes(`${et}:`) && 'lud-tag--on'].filter(Boolean).join(' ')}
                aria-pressed={observaciones.includes(`${et}:`)}
                onClick={() => agregarEtiqueta(et)}
              >
                {et}
              </button>
            ))}
          </div>
        </section>

        <div className="lud-info">
          <Clock size={18} />
          <span>Tiempo máximo de estancia: <strong>2 horas</strong> · Se generará un ticket con folio al registrar.</span>
        </div>

        {error && <Alert variant="error">{error}</Alert>}
      </div>
    </Modal>
  );
}

// ── Tarjeta de niño ───────────────────────────────────────────────────────────
function NinoCard({ nino, indice, saliendo, onSalida }) {
  const minutos = getMinutosTranscurridos(nino);
  const estado = getEstado(minutos);
  const excedido = estado.key === 'excedido';
  const nombre = getNombreNino(nino);
  const tono = excedido ? 'red' : estado.key === 'por-vencer' ? 'amber' : PALETA_AVATAR[indice % PALETA_AVATAR.length];
  const tutor = getNombreTutor(nino);
  const numero = nino.numero_socio ? ` · #${nino.numero_socio}` : '';
  const pct = Math.min(100, Math.round((minutos / LUDOTECA_MAX_MIN) * 100));

  return (
    <article className={['lud-nino', excedido && 'lud-nino--excedido'].filter(Boolean).join(' ')}>
      <div>
        <div className="lud-nino__top">
          <span className={`lud-avatar lud-avatar--${tono}`}>{iniciales(nombre)}</span>
          <div className="lud-nino__datos">
            <h3 className="lud-nino__nombre">{nombre}</h3>
            <span className={`lud-pill lud-pill--${estado.key}`}>
              <span className="lud-pill__dot" />
              {estado.label}
            </span>
            <p className="lud-nino__tutor">Tutor: {tutor}{numero}</p>
          </div>
        </div>
        {nino.observaciones && <p className="lud-nino__obs">Obs.: {nino.observaciones}</p>}
        <div className="lud-nino__tiempo">
          <span>Entrada {formatHora(nino.hora_entrada_local || nino.hora_entrada)}</span>
          <strong className={excedido ? 'lud-extra' : undefined}>
            {excedido ? `+${minutos - LUDOTECA_MAX_MIN} min extra` : duracionTexto(minutos)}
          </strong>
        </div>
        <div className={`lud-barra lud-barra--${estado.key}`} role="progressbar" aria-valuemin={0} aria-valuemax={LUDOTECA_MAX_MIN} aria-valuenow={Math.min(minutos, LUDOTECA_MAX_MIN)} aria-label="Tiempo de estancia">
          <div className="lud-barra__fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <button
        type="button"
        className={excedido ? 'lud-btn-salida lud-btn-salida--urgente' : 'lud-btn-salida'}
        disabled={saliendo}
        onClick={() => onSalida(nino.registro_id)}
      >
        {excedido && <AlertTriangle size={18} />}
        {saliendo ? 'Registrando...' : excedido ? 'Registrar salida urgente' : 'Registrar salida'}
      </button>
    </article>
  );
}

// ── Historial (abierto, con buscador) ─────────────────────────────────────────
function SeccionHistorial({ historial, cargando }) {
  const [busqueda, setBusqueda] = useState('');

  const filtrados = historial.filter((r) => {
    const texto = `${getNombreNino(r)} ${getNombreTutor(r)}`.toLowerCase();
    return texto.includes(busqueda.toLowerCase());
  });

  const dia = (ts) => {
    const d = aDate(ts);
    if (!d) return '—';
    const hoy = ahoraMX(); hoy.setHours(0, 0, 0, 0);
    const ayer = new Date(hoy); ayer.setDate(ayer.getDate() - 1);
    const base = new Date(d); base.setHours(0, 0, 0, 0);
    const hora = formatHora(ts);
    if (base.getTime() === hoy.getTime()) return `Hoy, ${hora}`;
    if (base.getTime() === ayer.getTime()) return `Ayer, ${hora}`;
    return formatFechaHora(ts);
  };

  const duracion = (r) => {
    const e = aDate(r.hora_entrada_local || r.hora_entrada);
    const s = aDate(r.hora_salida_local || r.hora_salida);
    return e && s ? duracionTexto((s - e) / 60000) : '—';
  };

  return (
    <section className="lud-historial" aria-label="Historial reciente">
      <div className="lud-historial__head">
        <div>
          <h2 className="lud-historial__titulo">Historial de los últimos 7 días</h2>
          <p className="lud-historial__sub">Registro histórico de entradas y salidas completadas</p>
        </div>
        <label className="lud-buscador">
          <Search size={18} />
          <input
            type="search"
            placeholder="Buscar por niño o socio..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-label="Buscar en el historial"
          />
        </label>
      </div>

      {cargando ? (
        <LoadingState rows={3} label="Cargando historial..." />
      ) : filtrados.length === 0 ? (
        <EmptyState
          compact
          title="Sin registros"
          message={busqueda ? 'Sin resultados para esa búsqueda' : 'Sin registros en los últimos 7 días'}
        />
      ) : (
        <div className="lud-tabla-wrap">
          <table className="lud-tabla">
            <thead>
              <tr>
                <th>Niño</th><th>Tutor</th><th>Entrada</th><th>Salida</th><th>Duración</th><th className="lud-der">Estado</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((r, i) => {
                const terminado = Boolean(r.hora_salida || r.hora_salida_local || r.finalizado);
                return (
                  <tr key={r.registro_id || i}>
                    <td className="lud-fuerte">{getNombreNino(r)}</td>
                    <td>{getNombreTutor(r)}{r.numero_socio ? ` · #${r.numero_socio}` : ''}</td>
                    <td className="lud-suave">{dia(r.hora_entrada_local || r.hora_entrada)}</td>
                    <td className="lud-suave">{terminado ? dia(r.hora_salida_local || r.hora_salida) : '—'}</td>
                    <td className="lud-fuerte">{duracion(r)}</td>
                    <td className="lud-der">
                      <span className={terminado ? 'lud-pill lud-pill--en-tiempo' : 'lud-pill lud-pill--curso'}>
                        <span className="lud-pill__dot lud-pill__dot--sm" />
                        {terminado ? 'Completado' : 'En curso'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────
function Ludoteca() {
  const { toast, showConfirm } = useNotification();
  const [ninos, setNinos] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [aforoMax, setAforoMax] = useState(AFORO_POR_DEFECTO);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showEntrada, setShowEntrada] = useState(false);
  const [ticket, setTicket] = useState(null);
  const [salidasEnCurso, setSalidasEnCurso] = useState({});

  const fetchNinos = useCallback(async () => {
    try {
      const data = await apiRequest('/ludoteca/activos');
      setNinos(unwrapList(data, ['data']));
      setError('');
    } catch (err) {
      setNinos([]);
      setError(err.message || 'No se pudo cargar la ludoteca');
    } finally {
      setLoading(false);
    }
    // Datos de apoyo del diseño: no bloquean la pantalla si fallan
    try {
      const aforo = await apiRequest('/ludoteca/aforo');
      if (Number(aforo?.maximo) > 0) setAforoMax(Number(aforo.maximo));
    } catch { /* se queda con el valor por defecto */ }
    try {
      const hist = await apiRequest('/ludoteca/historial?dias=7');
      setHistorial(unwrapList(hist, ['data']));
    } catch {
      setHistorial([]);
    } finally {
      setCargandoHistorial(false);
    }
  }, []);

  useEffect(() => { fetchNinos(); }, [fetchNinos]);

  const handleSalida = async (registroId) => {
    if (!await showConfirm('¿Registrar salida de este niño?', { confirmLabel: 'Registrar salida' })) return;

    setSalidasEnCurso((prev) => ({ ...prev, [registroId]: true }));
    try {
      const data = await apiRequest(`/ludoteca/salida/${registroId}`, { method: 'PATCH' });
      if (data?.sancion_generada) {
        toast(`Salida registrada. Se generó una sanción por exceso de tiempo (${data.duracion_minutos} min).`, 'warning');
      } else {
        toast('Salida registrada correctamente', 'success');
      }
      fetchNinos();
    } catch (err) {
      toast(err.message || 'Error al registrar salida', 'error');
    } finally {
      setSalidasEnCurso((prev) => {
        const next = { ...prev };
        delete next[registroId];
        return next;
      });
    }
  };

  const { excedidos, porVencer } = useMemo(() => {
    let exc = 0;
    let pv = 0;
    ninos.forEach((n) => {
      const key = getEstado(getMinutosTranscurridos(n)).key;
      if (key === 'excedido') exc += 1;
      if (key === 'por-vencer') pv += 1;
    });
    return { excedidos: exc, porVencer: pv };
  }, [ninos]);

  const ocupacion = useMemo(() => ocupacionPorHora(historial), [historial]);
  const porcentaje = aforoMax > 0 ? Math.round((ninos.length / aforoMax) * 100) : 0;

  if (loading) return <LoadingState rows={4} label="Cargando ludoteca..." />;

  return (
    <div className="lud">
      <section className="lud-top" aria-label="Resumen y estado general">
        <div className="lud-hero">
          <img className="lud-hero__marca" src={brand.logos.atleta.simbolo.blanco} alt="" aria-hidden="true" />
          <div className="lud-hero__fila">
            <span className="lud-hero__badge"><span className="lud-hero__dot" />Capacidad en tiempo real</span>
            <button type="button" className="lud-hero__btn" onClick={() => setShowEntrada(true)}>
              <Plus size={20} />
              Registrar entrada
            </button>
          </div>
          <div className="lud-hero__fila lud-hero__fila--abajo">
            <div>
              <div className="lud-hero__cifra">
                <span className="lud-hero__num">{ninos.length}</span>
                <span className="lud-hero__txt">{ninos.length === 1 ? 'niño' : 'niños'} en la ludoteca</span>
              </div>
              <p className="lud-hero__cap">Capacidad máxima autorizada: {aforoMax} niños · {porcentaje} % ocupada</p>
            </div>
            <div className="lud-chart" role="img" aria-label="Niños en la ludoteca por hora">
              <div className="lud-chart__head">
                <span>Ocupación por hora</span>
                <span className="lud-chart__pico">
                  {ocupacion.pico ? `Hora pico: ${ocupacion.pico.hora}:00 hrs` : 'Sin movimiento hoy'}
                </span>
              </div>
              <div className="lud-chart__bars">
                {ocupacion.datos.map((d) => {
                  const esPico = ocupacion.pico?.hora === d.hora;
                  const alto = ocupacion.max ? Math.max(6, Math.round((d.valor / ocupacion.max) * 30)) : 6;
                  return (
                    <div key={d.hora} className="lud-chart__col">
                      <div className={esPico ? 'lud-chart__bar lud-chart__bar--pico' : 'lud-chart__bar'} style={{ height: `${alto}px` }} title={`${d.valor} niños`} />
                      <span className={esPico ? 'lud-chart__h lud-chart__h--pico' : 'lud-chart__h'}>{d.hora}h</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="lud-kpis">
          <div className="lud-kpi lud-kpi--amber">
            <div className="lud-kpi__fila">
              <span className="lud-kpi__label">Por vencer</span>
              <span className="lud-kpi__icono"><Clock size={22} /></span>
            </div>
            <div>
              <span className="lud-kpi__num">{porVencer}</span>
              <span className="lud-kpi__hint">Próximo a su límite (90 a 120 min)</span>
            </div>
          </div>
          <div className="lud-kpi lud-kpi--red">
            <div className="lud-kpi__fila">
              <span className="lud-kpi__label">Excedidos</span>
              <span className="lud-kpi__icono"><AlertTriangle size={22} /></span>
            </div>
            <div>
              <span className="lud-kpi__num">{excedidos}</span>
              <span className="lud-kpi__hint">Superan el límite de 2 horas</span>
            </div>
          </div>
        </div>
      </section>

      {error && <ErrorState message={error} onRetry={fetchNinos} />}

      <section className="lud-activos" aria-label="Niños en estancia activa">
        <div className="lud-activos__head">
          <h2>Niños en estancia activa</h2>
          <span className="lud-contador">{ninos.length} {ninos.length === 1 ? 'activo' : 'activos'}</span>
        </div>
        {ninos.length === 0 && !error ? (
          <EmptyState
            icon={<Users size={24} />}
            title="Sin niños en la ludoteca"
            message="Registra una entrada para comenzar."
            action={
              <Button onClick={() => setShowEntrada(true)}>
                <Plus size={16} />
                Registrar entrada
              </Button>
            }
          />
        ) : (
          <div className="lud-grid">
            {ninos.map((nino, i) => (
              <NinoCard
                key={nino.registro_id}
                nino={nino}
                indice={i}
                saliendo={Boolean(salidasEnCurso[nino.registro_id])}
                onSalida={handleSalida}
              />
            ))}
          </div>
        )}
      </section>

      <SeccionHistorial historial={historial} cargando={cargandoHistorial} />

      {showEntrada && (
        <ModalRegistroEntrada
          onClose={() => setShowEntrada(false)}
          onExito={(t) => { setShowEntrada(false); setTicket(t); fetchNinos(); }}
        />
      )}
      {ticket && <TicketModal ticket={ticket} onClose={() => setTicket(null)} />}
    </div>
  );
}

export default Ludoteca;
