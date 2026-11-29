import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar, CheckCircle, Clock, Download, Eye, LogOut, Mail, Pencil,
  Plus, Printer, QrCode, RefreshCw, Search, UserPlus, Users
} from 'lucide-react';
import { adminApi } from '../../../services/api';
import { useNotification } from '../../../context/NotificationContext';
import {
  Alert, Badge, Button, Checkbox, EmptyState, ErrorState,
  IconButton, Input, LoadingState, Modal, SegmentedControl, Select, SelectTile, SocioPicker,
  Stack, Text, Textarea
} from '../../../components/ui';
import { formatDateTime, normalizeText } from '../../../utils/adminData';
import { CabeceraModal } from './CabeceraModal';
import { brand } from '../../../config/brand';
import './Ludoteca.css';
import './RecepcionVisitas.css';

const MX_TIMEZONE = 'America/Mexico_City';

const initialFormData = {
  tipo_pase: 'visita',
  socio_id: '',
  nombre_completo: '',
  identificacion: '',
  correo: '',
  telefono: '',
  mayor_16: true,
  observaciones: '',
  confirmacion_tutor: false
};

const initialEditData = {
  nombre_completo: '',
  telefono: '',
  correo: '',
  identificacion: '',
  observaciones: '',
  tipo_pase: 'visita',
  socio_id: ''
};

function getVisitanteNombre(visita) {
  return visita.nombre_completo || [visita.nombre, visita.apellidos].filter(Boolean).join(' ').trim();
}

function getAnfitrionNombre(visita) {
  const nombreCompleto = [
    visita?.socio_anfitrion_nombre,
    visita?.socio_anfitrion_apellido,
    visita?.socio_anfitrion_apellido_materno
  ].filter(Boolean).join(' ').trim();

  if (nombreCompleto) return nombreCompleto;
  if (visita?.socio_nombre) return visita.socio_nombre;

  const socioId = visita?.socio_anfitrion_id || visita?.socio_id;
  return socioId ? `Socio #${socioId}` : '';
}

function formatCorto(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es-MX', { timeZone: MX_TIMEZONE, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function formatHour(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString('es-MX', { timeZone: MX_TIMEZONE, hour: '2-digit', minute: '2-digit' });
}

const TIPOS_PASE = [
  { value: 'visita', title: 'Visita', meta: 'Entra con un socio anfitrión' },
  { value: 'dia', title: 'Pase de un día', meta: 'No requiere anfitrión' }
];

const nombreSocio = (s) => [s.nombres, s.apellido_paterno, s.apellido_materno].filter(Boolean).join(' ').trim();

const filtrarSocios = (socios, texto) => {
  const term = normalizeText(texto);
  if (!term) return socios;
  return socios.filter(s =>
    [s.nombres, s.apellido_paterno, s.apellido_materno, s.email, s.numero_socio, s.tipo_socio, s.tipo]
      .some(v => normalizeText(v).includes(term))
  );
};

const opcionSocio = (s) => ({
  id: s.socio_id,
  nombre: nombreSocio(s),
  numero: s.numero_socio || '',
  detalle: [s.email || 'Sin correo', s.tipo_socio || s.tipo || 'Socio'].join(' · ')
});

function Dato({ label, children }) {
  return (
    <div className="visitas-dato">
      <Text variant="caption">{label}</Text>
      <div className="visitas-dato__valor">{children}</div>
    </div>
  );
}


function iniciales(nombre) {
  const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  return (partes[0][0] + (partes[1]?.[0] || '')).toUpperCase();
}

function horaMX(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return Number(d.toLocaleString('en-US', { timeZone: MX_TIMEZONE, hour: 'numeric', hour12: false })) % 24;
}

function diaMX(ts) {
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA', { timeZone: MX_TIMEZONE });
}

// Entradas de hoy en cada una de las últimas 6 horas
function entradasPorHora(registros) {
  const hoy = diaMX(new Date());
  const horaActual = horaMX(new Date());
  const horas = [];
  for (let i = 5; i >= 0; i -= 1) {
    const h = horaActual - i;
    if (h >= 0) horas.push(h);
  }
  const datos = horas.map((h) => ({
    hora: h,
    valor: registros.filter((r) => diaMX(r.hora_entrada) === hoy && horaMX(r.hora_entrada) === h).length
  }));
  const max = Math.max(0, ...datos.map((d) => d.valor));
  const pico = max > 0 ? datos.find((d) => d.valor === max) : null;
  return { datos, max, pico };
}

function tiempoDentro(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const min = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m} min` : `${h} h ${String(m).padStart(2, '0')} min`;
}

function RecepcionVisitas() {
  const { toast, showConfirm } = useNotification();
  const [visitasActivas, setVisitasActivas] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [socios, setSocios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(initialFormData);
  const [socioSelectorTerm, setSocioSelectorTerm] = useState('');
  const [filtro, setFiltro] = useState('');
  const [filterHistorial, setFilterHistorial] = useState('');
  const [loadError, setLoadError] = useState('');
  const [closingVisits, setClosingVisits] = useState(false);
  const [savingExit, setSavingExit] = useState(null);
  const [qrModal, setQrModal] = useState({ open: false, qrImage: null, nombre: '', expiraEn: null, correo: '' });
  const [viewingVisita, setViewingVisita] = useState(null);
  const [editingVisita, setEditingVisita] = useState(null);
  const [editData, setEditData] = useState(initialEditData);
  const [editSocioTerm, setEditSocioTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [loadingQr, setLoadingQr] = useState(false);
  const qrPrintRef = useRef(null);

  const fetchData = async () => {
    try {
      await adminApi.cerrarVisitasVencidas().catch(() => null);
      const [visitasData, sociosData, historialData] = await Promise.all([
        adminApi.getVisitasActivas(),
        adminApi.getSociosVisitas(),
        adminApi.getHistorialVisitas(7)
      ]);
      setVisitasActivas(visitasData);
      setHistorial(historialData);
      setSocios(sociosData);
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Error al cargar recepcion');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const showToast = (message) => toast(message, 'success');

  const resetModalState = () => {
    setShowModal(false);
    setFormData(initialFormData);
    setSocioSelectorTerm('');
  };

  const filteredSocios = useMemo(() => filtrarSocios(socios, socioSelectorTerm), [socios, socioSelectorTerm]);

  const filteredSociosEdit = useMemo(() => filtrarSocios(socios, editSocioTerm), [socios, editSocioTerm]);

  const registrarVisita = async (event) => {
    event.preventDefault();

    if (!formData.nombre_completo.trim()) {
      toast('El nombre completo es obligatorio.', 'warning');
      return;
    }
    if (!formData.telefono.trim()) {
      toast('El teléfono es obligatorio.', 'warning');
      return;
    }
    if (!formData.mayor_16 && !formData.confirmacion_tutor) {
      toast('Para menores de 16 años debes confirmar que ingresará con un tutor.', 'warning');
      return;
    }
    if (formData.tipo_pase === 'visita' && !formData.socio_id) {
      toast('Debes seleccionar un socio activo para una visita.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await adminApi.registrarVisita({
        tipo_pase: formData.tipo_pase,
        socio_id: formData.tipo_pase === 'visita' ? Number(formData.socio_id) : null,
        socio_anfitrion_id: formData.tipo_pase === 'visita' ? Number(formData.socio_id) : null,
        nombre_completo: formData.nombre_completo.trim(),
        identificacion: formData.identificacion.trim(),
        correo: formData.correo.trim(),
        telefono: formData.telefono.trim(),
        mayor_16: formData.mayor_16,
        observaciones: formData.observaciones.trim()
      });

      const nombreGuardado = formData.nombre_completo.trim();
      const correoGuardado = formData.correo.trim();

      resetModalState();
      await fetchData();

      if (response?.qr_image) {
        setQrModal({ open: true, qrImage: response.qr_image, nombre: nombreGuardado, expiraEn: response.expira_en, correo: correoGuardado });
      } else {
        showToast('Visita registrada correctamente');
      }

      if (!correoGuardado) {
        toast('Registrado sin correo: no se enviará la confirmación por email', 'warning');
      }
    } catch (error) {
      toast(error.message || 'Error al registrar visita', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintQr = () => {
    const imgSrc = qrModal.qrImage;
    const nombre = qrModal.nombre;
    const expiraTexto = qrModal.expiraEn
      ? new Date(qrModal.expiraEn).toLocaleString('es-MX', { timeZone: MX_TIMEZONE })
      : '24 horas';

    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'display:none;';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><title>QR Visita</title><style>body{margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:Arial,sans-serif;background:#fff;}img{width:260px;height:260px;border:2px solid #dbeafe;border-radius:16px;padding:10px;}h2{font-size:18px;font-weight:700;margin-bottom:12px;}p{font-size:12px;color:#64748b;margin-top:8px;}</style></head><body><h2>${nombre}</h2><img src="${imgSrc}" alt="QR"/><p>Válido hasta: ${expiraTexto}</p></body></html>`);
    doc.close();
    setTimeout(() => { iframe.contentWindow.print(); document.body.removeChild(iframe); }, 500);
  };

  const handleEmailQr = () => {
    const subject = encodeURIComponent(`QR de acceso - ${qrModal.nombre}`);
    const body = encodeURIComponent(
      `Hola ${qrModal.nombre},\n\nTu código QR de acceso ya está listo.\n` +
      `Válido hasta: ${qrModal.expiraEn ? new Date(qrModal.expiraEn).toLocaleString('es-MX', { timeZone: MX_TIMEZONE }) : '24 horas'}\n\nClub Deportivo`
    );
    window.open(`mailto:${qrModal.correo ? encodeURIComponent(qrModal.correo) : ''}?subject=${subject}&body=${body}`, '_blank');
  };

  const handleDownloadQr = () => {
    const link = document.createElement('a');
    link.href = qrModal.qrImage;
    link.download = `qr_visita_${qrModal.nombre.replace(/\s+/g, '_')}.png`;
    link.click();
  };

  const registrarSalida = async (visitaId) => {
    if (!await showConfirm('¿Registrar salida del visitante?')) return;
    setSavingExit(visitaId);
    try {
      await adminApi.registrarSalidaVisita(visitaId);
      if (viewingVisita?.visita_id === visitaId || viewingVisita?.pase_id === visitaId) setViewingVisita(null);
      await fetchData();
      showToast('Salida registrada correctamente');
    } catch (error) {
      toast(error.message || 'Error al registrar salida', 'error');
    } finally {
      setSavingExit(null);
    }
  };

  const cerrarVencidas = async () => {
    setClosingVisits(true);
    try {
      const result = await adminApi.cerrarVisitasVencidas();
      await fetchData();
      const cerradas = Number(result?.cerradas || 0);
      showToast(cerradas > 0 ? `Se cerraron ${cerradas} visita(s) vencida(s).` : 'No había visitas vencidas por cerrar.');
    } catch (error) {
      toast(error.message || 'Error al cerrar visitas vencidas', 'error');
    } finally {
      setClosingVisits(false);
    }
  };

  const openEdit = (visita) => {
    setEditingVisita(visita);
    const socioId = visita.socio_anfitrion_id || visita.socio_id || '';
    const socioObj = socios.find(s => String(s.socio_id) === String(socioId));
    const socioNombre = socioObj
      ? [socioObj.nombres, socioObj.apellido_paterno, socioObj.apellido_materno].filter(Boolean).join(' ')
      : '';
    setEditData({
      nombre_completo: getVisitanteNombre(visita),
      telefono: visita.telefono || '',
      correo: visita.correo || '',
      identificacion: visita.identificacion || '',
      observaciones: visita.observaciones || visita.motivo || '',
      tipo_pase: visita.tipo_pase || 'visita',
      socio_id: String(socioId)
    });
    setEditSocioTerm(socioNombre);
    setViewingVisita(null);
  };

  const submitEdit = async (event) => {
    event.preventDefault();
    if (!editData.nombre_completo.trim()) {
      toast('El nombre es requerido.', 'warning');
      return;
    }
    setIsEditing(true);
    try {
      const id = editingVisita.pase_id || editingVisita.visita_id;
      await adminApi.actualizarVisita(id, {
        nombre_completo: editData.nombre_completo.trim(),
        telefono: editData.telefono.trim(),
        correo: editData.correo.trim(),
        identificacion: editData.identificacion.trim(),
        observaciones: editData.observaciones.trim(),
        tipo_pase: editData.tipo_pase,
        socio_id: editData.tipo_pase === 'visita' && editData.socio_id ? Number(editData.socio_id) : null
      });
      setEditingVisita(null);
      await fetchData();
      showToast('Visita actualizada correctamente');
    } catch (error) {
      toast(error.message || 'Error al actualizar visita', 'error');
    } finally {
      setIsEditing(false);
    }
  };

  const verQr = async (visita) => {
    const id = visita.pase_id || visita.visita_id;
    setLoadingQr(true);
    try {
      const response = await adminApi.obtenerQrVisita(id);
      setViewingVisita(null);
      setQrModal({
        open: true,
        qrImage: response.qr_image,
        nombre: getVisitanteNombre(visita),
        expiraEn: response.expira_en,
        correo: visita.correo || ''
      });
    } catch (error) {
      toast(error.message || 'No se pudo obtener el QR', 'error');
    } finally {
      setLoadingQr(false);
    }
  };

  const kpis = useMemo(() => {
    const visitas = historial.filter(r => r.tipo_pase === 'visita').length;
    const pasesDia = historial.filter(r => r.tipo_pase === 'dia').length;
    const finalizadas = historial.filter(r => Boolean(r.hora_salida)).length;
    return { activos: visitasActivas.length, finalizadas, visitas, pasesDia };
  }, [historial, visitasActivas]);

  const visitasFiltradas = useMemo(() => {
    const query = normalizeText(filtro);
    return visitasActivas.filter(v => {
      const text = normalizeText([getVisitanteNombre(v), v.identificacion, getAnfitrionNombre(v), v.numero_socio, v.motivo, v.observaciones].filter(Boolean).join(' '));
      return !query || text.includes(query);
    });
  }, [visitasActivas, filtro]);

  const historialFiltrado = useMemo(() => {
    const query = normalizeText(filtro);
    return historial.filter(r => {
      const finalizada = Boolean(r.hora_salida);
      const text = normalizeText([getVisitanteNombre(r), r.identificacion, getAnfitrionNombre(r), r.numero_socio, r.motivo, r.observaciones].filter(Boolean).join(' '));
      if (query && !text.includes(query)) return false;
      if (filterHistorial === 'activas' && finalizada) return false;
      if (filterHistorial === 'finalizadas' && !finalizada) return false;
      return true;
    });
  }, [historial, filtro, filterHistorial]);

  const ocupacion = useMemo(() => entradasPorHora(historial), [historial]);
  const idDe = (v) => v.visita_id || v.pase_id;
  const tipoBadge = (r) => (
    <Badge variant={r.tipo_pase === 'dia' ? 'warning' : 'info'}>{r.tipo_pase === 'dia' ? 'Pase de un día' : 'Visita'}</Badge>
  );

  const socioElegido = (id) => {
    const s = socios.find(x => String(x.socio_id) === String(id));
    return s ? opcionSocio(s) : null;
  };

  const cambiarTipo = (setData, setTerm) => (next) => {
    setData(prev => ({ ...prev, tipo_pase: next, socio_id: next === 'visita' ? prev.socio_id : '' }));
    if (next !== 'visita') setTerm('');
  };

  const renderTipo = (data, setData, setTerm) => (
    <Stack direction="row" gap={12} grow minChild={200}>
      {TIPOS_PASE.map(tp => (
        <SelectTile
          key={tp.value}
          title={tp.title}
          meta={tp.meta}
          selected={data.tipo_pase === tp.value}
          onClick={() => cambiarTipo(setData, setTerm)(tp.value)}
        />
      ))}
    </Stack>
  );

  const renderAnfitrion = (data, setData, term, setTerm, lista, requerido) => (
    <SocioPicker
      variant="solid"
      withinDialog
      markRequired={requerido}
      label="Socio anfitrión"
      placeholder="Buscar por nombre, correo o número de socio"
      value={socioElegido(data.socio_id)}
      onChange={(op) => { setData(prev => ({ ...prev, socio_id: op ? op.id : '' })); if (!op) setTerm(''); }}
      onSearch={setTerm}
      options={lista.slice(0, 8).map(opcionSocio)}
      minChars={0}
    />
  );

  if (loading) return <LoadingState rows={4} label="Cargando recepción..." />;
  if (loadError) return <ErrorState message={loadError} onRetry={fetchData} />;

  const qrVigencia = qrModal.expiraEn
    ? new Date(qrModal.expiraEn).toLocaleString('es-MX', { timeZone: MX_TIMEZONE })
    : '24 horas';

  return (
    <Stack gap={24}>
      <section className="lud-top" aria-label="Resumen de accesos">
        <div className="lud-hero">
          <img className="lud-hero__marca" src={brand.logos.atleta.simbolo.blanco} alt="" aria-hidden="true" />
          <div className="lud-hero__fila">
            <span className="lud-hero__badge"><span className="lud-hero__dot" />Accesos en tiempo real</span>
            <button type="button" className="lud-hero__btn" onClick={() => setShowModal(true)}>
              <UserPlus size={20} />
              Registrar pase
            </button>
          </div>
          <div className="lud-hero__fila lud-hero__fila--abajo">
            <div>
              <div className="lud-hero__cifra">
                <span className="lud-hero__num">{visitasActivas.length}</span>
                <span className="lud-hero__txt">{visitasActivas.length === 1 ? 'visita dentro' : 'visitas dentro'} del club</span>
              </div>
              <p className="lud-hero__cap">{kpis.visitas} con socio anfitrión · {kpis.pasesDia} {kpis.pasesDia === 1 ? 'pase' : 'pases'} de un día · {historial.length} registros en 7 días</p>
            </div>
            <div className="lud-chart" role="img" aria-label="Entradas por hora">
              <div className="lud-chart__head">
                <span>Entradas por hora</span>
                <span className="lud-chart__pico">{ocupacion.pico ? `Hora pico: ${ocupacion.pico.hora}:00 hrs` : 'Sin entradas hoy'}</span>
              </div>
              <div className="lud-chart__bars">
                {ocupacion.datos.map((d) => {
                  const esPico = ocupacion.pico?.hora === d.hora;
                  const alto = ocupacion.max ? Math.max(6, Math.round((d.valor / ocupacion.max) * 30)) : 6;
                  return (
                    <div key={d.hora} className="lud-chart__col">
                      <div className={esPico ? 'lud-chart__bar lud-chart__bar--pico' : 'lud-chart__bar'} style={{ height: `${alto}px` }} title={`${d.valor} entradas`} />
                      <span className={esPico ? 'lud-chart__h lud-chart__h--pico' : 'lud-chart__h'}>{d.hora}h</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="lud-kpis">
          <div className="lud-kpi lud-kpi--green">
            <div className="lud-kpi__fila">
              <span className="lud-kpi__label">Finalizados</span>
              <span className="lud-kpi__icono"><CheckCircle size={22} /></span>
            </div>
            <div>
              <span className="lud-kpi__num">{kpis.finalizadas}</span>
              <span className="lud-kpi__hint">Salidas de los últimos 7 días</span>
            </div>
          </div>
          <div className="lud-kpi lud-kpi--amber">
            <div className="lud-kpi__fila">
              <span className="lud-kpi__label">Pases de un día</span>
              <span className="lud-kpi__icono"><Calendar size={22} /></span>
            </div>
            <div>
              <span className="lud-kpi__num">{kpis.pasesDia}</span>
              <span className="lud-kpi__hint">Sin socio anfitrión</span>
            </div>
          </div>
        </div>
      </section>

      <section className="lud-activos" aria-label="Visitas activas">
        <div className="lud-activos__head">
          <h2>Visitas activas</h2>
          <span className="lud-contador">{visitasFiltradas.length} {visitasFiltradas.length === 1 ? 'activa' : 'activas'}</span>
          <label className="lud-buscador lud-buscador--fin">
            <Search size={18} />
            <input
              type="search"
              placeholder="Buscar visitante o anfitrión..."
              value={filtro}
              onChange={e => setFiltro(e.target.value)}
              aria-label="Buscar visitante o anfitrión"
            />
          </label>
        </div>
        {visitasFiltradas.length === 0 ? (
          <EmptyState
            icon={<Users size={24} />}
            title="Sin visitas activas"
            message="No hay visitas dentro del club en este momento."
            action={<Button onClick={() => setShowModal(true)}><Plus size={16} /> Registrar pase</Button>}
          />
        ) : (
          <div className="lud-grid">
            {visitasFiltradas.map((visita, i) => {
              const dia = visita.tipo_pase === 'dia';
              return (
                <article key={idDe(visita)} className="lud-nino">
                  <div>
                    <div className="lud-nino__top">
                      <span className={`lud-avatar lud-avatar--${dia ? 'amber' : ['sky', 'green', 'violet'][i % 3]}`}>{iniciales(getVisitanteNombre(visita))}</span>
                      <div className="lud-nino__datos">
                        <h3 className="lud-nino__nombre">{getVisitanteNombre(visita)}</h3>
                        <span className={dia ? 'lud-pill lud-pill--por-vencer' : 'lud-pill lud-pill--curso'}>
                          <span className="lud-pill__dot" />
                          {dia ? 'Pase de un día' : 'Visita'}
                        </span>
                        <p className="lud-nino__tutor">
                          {dia ? 'Sin socio anfitrión' : `Anfitrión: ${getAnfitrionNombre(visita) || 'Sin socio asociado'}`}
                        </p>
                      </div>
                    </div>
                    <div className="lud-nino__tiempo">
                      <span>Entrada {formatHour(visita.hora_entrada)}</span>
                      <strong>{tiempoDentro(visita.hora_entrada)} dentro</strong>
                    </div>
                    <p className="lud-nino__contacto">
                      {visita.correo || visita.telefono || 'Sin contacto'}
                      {(visita.observaciones || visita.motivo) ? ` · ${visita.observaciones || visita.motivo}` : ''}
                    </p>
                  </div>
                  <div className="lud-acciones-dos">
                    <button type="button" className="lud-btn-salida" onClick={() => setViewingVisita(visita)}>
                      <Eye size={16} /> Detalle
                    </button>
                    <button
                      type="button"
                      className="lud-btn-salida lud-btn-salida--navy"
                      disabled={savingExit === idDe(visita)}
                      onClick={() => registrarSalida(idDe(visita))}
                    >
                      <LogOut size={16} /> {savingExit === idDe(visita) ? 'Guardando...' : 'Finalizar'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="lud-historial" aria-label="Historial de visitas">
        <div className="lud-historial__head">
          <div>
            <h2 className="lud-historial__titulo">Historial de los últimos 7 días</h2>
            <p className="lud-historial__sub">Registro de pases y visitas con su entrada y salida</p>
          </div>
          <div className="lud-historial__tools">
            <div className="lud-tags" role="group" aria-label="Filtrar historial">
              {[['', 'Todos'], ['activas', 'Activas'], ['finalizadas', 'Finalizadas']].map(([val, txt]) => (
                <button
                  key={txt}
                  type="button"
                  className={['lud-tag', filterHistorial === val && 'lud-tag--on-navy'].filter(Boolean).join(' ')}
                  aria-pressed={filterHistorial === val}
                  onClick={() => setFilterHistorial(val)}
                >
                  {txt}
                </button>
              ))}
            </div>
            <button type="button" className="lud-btn-salida lud-btn-chico" onClick={cerrarVencidas} disabled={closingVisits}>
              <RefreshCw size={16} /> {closingVisits ? 'Cerrando...' : 'Cerrar vencidas'}
            </button>
          </div>
        </div>

        {historialFiltrado.length === 0 ? (
          <EmptyState compact title="Sin registros" message="No hay registros para mostrar." />
        ) : (
          <div className="lud-tabla-wrap">
            <table className="lud-tabla">
              <thead>
                <tr><th>Visitante</th><th>Tipo</th><th>Anfitrión</th><th>Entrada</th><th>Salida</th><th>Estado</th><th className="lud-der">Acciones</th></tr>
              </thead>
              <tbody>
                {historialFiltrado.map((r) => {
                  const fin = Boolean(r.hora_salida);
                  const dia = r.tipo_pase === 'dia';
                  return (
                    <tr key={idDe(r)}>
                      <td className="lud-fuerte">{getVisitanteNombre(r)}</td>
                      <td><span className={dia ? 'lud-pill lud-pill--por-vencer' : 'lud-pill lud-pill--curso'}><span className="lud-pill__dot lud-pill__dot--sm" />{dia ? 'Pase de un día' : 'Visita'}</span></td>
                      <td>{getAnfitrionNombre(r) || '—'}</td>
                      <td className="lud-suave">{formatCorto(r.hora_entrada)}</td>
                      <td className="lud-suave">{fin ? formatCorto(r.hora_salida) : '—'}</td>
                      <td><span className={fin ? 'lud-pill lud-pill--neutro' : 'lud-pill lud-pill--en-tiempo'}><span className="lud-pill__dot lud-pill__dot--sm" />{fin ? 'Finalizada' : 'Activa'}</span></td>
                      <td className="lud-der">
                        <div className="visitas-acciones">
                          <IconButton label="Ver detalle" onClick={() => setViewingVisita(r)}><Eye size={16} /></IconButton>
                          <IconButton label="Editar" onClick={() => openEdit(r)}><Pencil size={16} /></IconButton>
                          {!fin && <IconButton label="Ver QR" onClick={() => verQr(r)} disabled={loadingQr}><QrCode size={16} /></IconButton>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        isOpen={qrModal.open}
        onClose={() => setQrModal(prev => ({ ...prev, open: false }))}
        maxWidth={420}
        hideHeader
        title="QR de acceso generado"
        footer={<Button onClick={() => setQrModal(prev => ({ ...prev, open: false }))}>Cerrar</Button>}
      >
        <CabeceraModal icono={<QrCode size={22} />} titulo="QR de acceso generado" subtitulo="Muéstralo en el acceso del club." onClose={() => setQrModal(prev => ({ ...prev, open: false }))} />
        <Stack gap={12} align="center">
          <Text variant="subheading">{qrModal.nombre}</Text>
          {!qrModal.correo && <Alert variant="warning">Registrado sin correo: no se enviará la confirmación por email</Alert>}
          <img ref={qrPrintRef} className="visitas-qr" src={qrModal.qrImage} alt="QR de acceso" />
          <Text variant="small" muted>Válido hasta: {qrVigencia}</Text>
          <Stack direction="row" gap={8} justify="center">
            <Button variant="secondary" onClick={handlePrintQr}><Printer size={15} /> Imprimir</Button>
            <Button variant="secondary" onClick={handleDownloadQr}><Download size={15} /> Descargar</Button>
            <Button variant="secondary" onClick={handleEmailQr} disabled={!qrModal.correo}><Mail size={15} /> Enviar por correo</Button>
          </Stack>
        </Stack>
      </Modal>

      {viewingVisita && (
        <Modal
          isOpen
          onClose={() => setViewingVisita(null)}
          maxWidth={560}
          hideHeader
          title="Detalle del pase"
          footer={(
            <>
              <Button variant="secondary" onClick={() => setViewingVisita(null)}>Cerrar</Button>
              <Button variant="secondary" onClick={() => openEdit(viewingVisita)}><Pencil size={14} /> Editar</Button>
              {!viewingVisita.hora_salida && (
                <>
                  <Button variant="secondary" onClick={() => verQr(viewingVisita)} disabled={loadingQr}>
                    <QrCode size={14} /> {loadingQr ? 'Cargando...' : 'Ver QR'}
                  </Button>
                  <Button
                    onClick={() => { registrarSalida(idDe(viewingVisita)); setViewingVisita(null); }}
                    disabled={savingExit === idDe(viewingVisita)}
                  >
                    <LogOut size={14} /> Registrar salida
                  </Button>
                </>
              )}
            </>
          )}
        >
          <CabeceraModal icono={<Eye size={22} />} titulo="Detalle del pase" subtitulo="Datos del visitante, anfitrión y fechas." onClose={() => setViewingVisita(null)} />
          <div className="visitas-detalle">
            <Dato label="Visitante"><strong>{getVisitanteNombre(viewingVisita)}</strong></Dato>
            <Dato label="Tipo de pase">{tipoBadge(viewingVisita)}</Dato>
            <Dato label="Teléfono">{viewingVisita.telefono || '-'}</Dato>
            <Dato label="Correo">{viewingVisita.correo || '-'}</Dato>
            <Dato label="Identificación">{viewingVisita.identificacion || '-'}</Dato>
            <Dato label="Mayor de 16 años">{viewingVisita.mayor_16 === false ? 'No' : 'Sí'}</Dato>
            <Dato label="Socio anfitrión">{getAnfitrionNombre(viewingVisita) || 'Sin socio asociado'}</Dato>
            <Dato label="Número de socio">{viewingVisita.numero_socio || '-'}</Dato>
            <Dato label="Entrada">{viewingVisita.hora_entrada ? formatDateTime(viewingVisita.hora_entrada) : '-'}</Dato>
            <Dato label="Salida">{viewingVisita.hora_salida ? formatDateTime(viewingVisita.hora_salida) : 'Aún dentro del club'}</Dato>
            <Dato label="Estado">
              <Badge variant={viewingVisita.hora_salida ? 'neutral' : 'success'}>{viewingVisita.hora_salida ? 'Finalizada' : 'Activa'}</Badge>
            </Dato>
            <div className="visitas-detalle__full">
              <Dato label="Observaciones">{viewingVisita.observaciones || viewingVisita.motivo || 'Sin observaciones'}</Dato>
            </div>
          </div>
        </Modal>
      )}

      <Modal
        isOpen={Boolean(editingVisita)}
        onClose={() => setEditingVisita(null)}
        maxWidth={640}
        hideHeader
        title="Editar pase"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setEditingVisita(null)}>Cancelar</Button>
            <Button type="submit" form="editar-visita-form" disabled={isEditing}>{isEditing ? 'Guardando...' : 'Guardar cambios'}</Button>
          </>
        )}
      >
        <CabeceraModal icono={<Pencil size={22} />} titulo="Editar pase" subtitulo="Corrige los datos del pase si hubo un error al registrar." onClose={() => setEditingVisita(null)} />
        <form id="editar-visita-form" onSubmit={submitEdit}>
          <Stack gap={16}>
            {renderTipo(editData, setEditData, setEditSocioTerm)}
            <Input label="Nombre completo" value={editData.nombre_completo} required
              onChange={e => setEditData(prev => ({ ...prev, nombre_completo: e.target.value }))} />
            <Stack direction="row" gap={12} grow minChild={200}>
              <Input label="Teléfono" value={editData.telefono}
                onChange={e => setEditData(prev => ({ ...prev, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
              <Input label="Correo electrónico" type="email" value={editData.correo}
                onChange={e => setEditData(prev => ({ ...prev, correo: e.target.value }))} />
            </Stack>
            <Input label="Identificación" value={editData.identificacion}
              onChange={e => setEditData(prev => ({ ...prev, identificacion: e.target.value }))} />
            {editData.tipo_pase === 'visita' && renderAnfitrion(editData, setEditData, editSocioTerm, setEditSocioTerm, filteredSociosEdit, false)}
            <Textarea label="Observaciones" rows={3} value={editData.observaciones}
              onChange={e => setEditData(prev => ({ ...prev, observaciones: e.target.value }))} />
          </Stack>
        </form>
      </Modal>

      <Modal
        isOpen={showModal}
        onClose={resetModalState}
        maxWidth={680}
        hideHeader
        title="Registrar pase"
        footer={(
          <>
            <Button variant="secondary" onClick={resetModalState}>Cancelar</Button>
            <Button type="submit" form="nuevo-pase-form" disabled={isSubmitting}>
              {isSubmitting ? 'Registrando...' : <><QrCode size={15} /> Registrar y generar QR</>}
            </Button>
          </>
        )}
      >
        <CabeceraModal icono={<UserPlus size={22} />} titulo="Registrar pase" subtitulo="Visitas con socio anfitrión o pases de un día sin anfitrión." onClose={resetModalState} />
        <form id="nuevo-pase-form" onSubmit={registrarVisita}>
          <Stack gap={16}>
            {renderTipo(formData, setFormData, setSocioSelectorTerm)}
            <SegmentedControl
              label="Edad"
              value={formData.mayor_16 ? 'si' : 'no'}
              onChange={(v) => setFormData(prev => ({ ...prev, mayor_16: v === 'si', confirmacion_tutor: v === 'si' ? false : prev.confirmacion_tutor }))}
              options={[{ value: 'si', label: 'Mayor de 16 años' }, { value: 'no', label: 'Menor de 16 años' }]}
            />
            {!formData.mayor_16 && (
              <Alert variant="warning">
                <strong>Menores de 16 años:</strong> deben ingresar con tutor y permanecer con él en todo momento.
                <Checkbox
                  label="Confirmo que se respetará esta restricción."
                  checked={formData.confirmacion_tutor}
                  onChange={e => setFormData(prev => ({ ...prev, confirmacion_tutor: e.target.checked }))}
                />
              </Alert>
            )}
            <Input label="Nombre completo" required value={formData.nombre_completo}
              onChange={e => setFormData(prev => ({ ...prev, nombre_completo: e.target.value }))} />
            <Stack direction="row" gap={12} grow minChild={200}>
              <Input label="Identificación" placeholder="INE, pasaporte, licencia, etc." value={formData.identificacion}
                onChange={e => setFormData(prev => ({ ...prev, identificacion: e.target.value }))} />
              <Input label="Teléfono" required value={formData.telefono}
                onChange={e => setFormData(prev => ({ ...prev, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
            </Stack>
            <Input label="Correo electrónico" type="email" placeholder="Opcional" value={formData.correo}
              onChange={e => setFormData(prev => ({ ...prev, correo: e.target.value }))} />
            {formData.tipo_pase === 'visita' && renderAnfitrion(formData, setFormData, socioSelectorTerm, setSocioSelectorTerm, filteredSocios, true)}
            <Textarea label="Motivo / observaciones" rows={3} placeholder="Opcional" value={formData.observaciones}
              onChange={e => setFormData(prev => ({ ...prev, observaciones: e.target.value }))} />
            <Alert variant="info">Al guardar se genera el QR de acceso. Si es visita debes asociarla a un socio activo.</Alert>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}

export default RecepcionVisitas;
