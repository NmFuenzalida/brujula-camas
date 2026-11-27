import { useRef, useState, useReducer, type CSSProperties } from "react";
import { Activity, ArrowLeftRight, ArrowRight, BedDouble, Box, ChartNoAxesColumn, Check, ChevronDown, ChevronRight, Clock3, FlaskConical, Layers, List, LockKeyhole, MapPin, MousePointer2, RotateCcw, Sparkles, X } from "lucide-react";
import Plano3D from "./Plano3D";
import compass from "./compass.svg";
import { camasIniciales, EC, pasos, resumen, salas, unidades, type Cama, type EstadoCama } from "./escenario";

type Movimiento = { id: number; texto: string };
type Escenario = { camas: Cama[]; movimientos: Movimiento[] };
type Accion = { tipo: "reiniciar" } | { tipo: "avanzar" | "solicitar" | "trasladar"; id: string; anterior: EstadoCama; destino?: string };
const inicio: Escenario = { camas: camasIniciales, movimientos: [] };

function actualizar(s: Escenario, accion: Accion): Escenario {
  if (accion.tipo === "reiniciar") return inicio;
  const cama = s.camas.find(c => c.id === accion.id);
  if (!cama || cama.estado !== accion.anterior) return s;
  let estado: EstadoCama;
  let destino: Cama | undefined;
  let texto: string;
  if (accion.tipo === "trasladar") {
    destino = s.camas.find(c => c.id === accion.destino && c.unidad !== cama.unidad && c.estado === "disponible");
    if (!destino || cama.estado !== "traslado_pendiente") return s;
    estado = "aseo_terminal";
    texto = `Traslado de ${cama.numero} a ${destino.numero}. La cama de origen pasa a aseo.`;
  } else if (accion.tipo === "solicitar") {
    if (cama.estado !== "ocupada") return s;
    estado = "traslado_pendiente";
    texto = `Cama ${cama.numero} · Traslado solicitado`;
  } else {
    const paso = pasos[cama.estado];
    if (!paso) return s;
    estado = paso.estado;
    texto = `Cama ${cama.numero} · ${EC[cama.estado].label} → ${EC[estado].label}`;
  }
  const camas = s.camas.map(c => c.id === cama.id ? { ...c, estado }
    : c.id === destino?.id ? { ...c, estado: "ocupada" as const } : c);
  return { camas, movimientos: [{ id: (s.movimientos[0]?.id ?? 0) + 1, texto }, ...s.movimientos] };
}

function colores(estado: EstadoCama): CSSProperties {
  const e = EC[estado];
  return { "--tinta": e.color, "--fondo": e.bg, "--borde": e.bd } as CSSProperties;
}

function Indicadores({ camas }: { camas: Cama[] }) {
  const r = resumen(camas);
  const cards = [
    { label: "Ocupación", value: r.porcentaje + "%", sub: `${r.ocupadas} de ${r.operativas} operativas`, estado: "ocupada", icon: Activity },
    { label: "Disponibles", value: r.disponibles, sub: "Listas para ingreso", estado: "disponible", icon: BedDouble },
    { label: "Reservadas", value: r.reservas, sub: "A la espera de ingreso", estado: "reservada", icon: LockKeyhole },
    { label: "En aseo", value: r.aseo, sub: "En preparación", estado: "aseo_terminal", icon: Sparkles },
  ] as const;
  return <div className="indicadores">{cards.map(({label, value, sub, estado, icon: Icon}) => (
    <div className="indicador" key={label} style={colores(estado)}>
      <div className="indicador-icono"><Icon size={20}/></div>
      <div><h2>{label}</h2><strong>{value}</strong><small>{sub}</small></div>
    </div>
  ))}</div>;
}

function Directorio({ camas, onSelect }: { camas: Cama[]; onSelect: (id: string) => void }) {
  return <div className="directorio">{salas.filter(s => camas.some(c => c.sala_id === s.id)).map(sala =>
    <div className="sala" key={sala.id}><h3><Layers size={14}/>{sala.nombre}</h3>
      <div className="camas">{camas.filter(c => c.sala_id === sala.id).map(c =>
        <button key={c.id} style={colores(c.estado)} title={EC[c.estado].label}
          aria-label={`Abrir cama ${c.numero}, ${EC[c.estado].label}`} onClick={() => onSelect(c.id)}>
          <span className="punto"/>{c.numero}
        </button>)}</div>
    </div>)}</div>;
}

function Distribucion({ camas }: { camas: Cama[] }) {
  return <div className="distribucion" aria-label="Distribución por estado">{(Object.keys(EC) as EstadoCama[]).map(e => {
    const n = camas.filter(c => c.estado === e).length;
    return n > 0 && <span key={e} style={{ flex: n, background: EC[e].color }} title={`${EC[e].label} · ${n}`}/>;
  })}</div>;
}

function Leyenda() {
  return <div className="leyenda">{Object.entries(EC).map(([key, e]) =>
    <span key={key}><i style={{ background: e.color }}/>{e.label}</span>)}</div>;
}

export default function App() {
  const [s, dispatch] = useReducer(actualizar, inicio);
  const [vista, setVista] = useState<"plano" | "resumen">("plano");
  const [unidad, setUnidad] = useState(unidades[0].id);
  const [modo, setModo] = useState<"3d" | "lista">("3d");
  const [id, setId] = useState<string | null>(null);
  const [destinoId, setDestinoId] = useState("");
  const panel = useRef<HTMLElement>(null);
  const camas = s.camas.filter(c => c.unidad === unidad);
  const salasUnidad = salas.filter(r => r.unidad === unidad);
  const seleccionada = camas.find(c => c.id === id);
  const destinos = s.camas.filter(c => c.unidad !== unidad && c.estado === "disponible");
  const destino = destinos.find(c => c.id === destinoId) ?? destinos[0];
  const paso = seleccionada && pasos[seleccionada.estado];

  function abrirUnidad(nueva: string) {
    setUnidad(nueva); setId(null); setDestinoId(""); setVista("plano");
  }

  function seleccionar(nueva: string) {
    setId(nueva); setDestinoId("");
    if (window.matchMedia("(max-width: 840px)").matches) {
      requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start" }));
    }
  }

  return <>
    <header className="cabecera"><div className="ancho barra">
      <a className="marca" href="./" aria-label="Brújula, inicio"><img src={compass} alt=""/>Brújula</a>
      <nav aria-label="Vistas">
        <button aria-current={vista === "plano" ? "page" : undefined} onClick={() => setVista("plano")}><Box/>Plano de camas</button>
        <button aria-current={vista === "resumen" ? "page" : undefined} onClick={() => setVista("resumen")}><ChartNoAxesColumn/>Resumen</button>
      </nav>
      <span className="demo"><FlaskConical size={15}/>Datos ficticios</span>
    </div></header>
    <main className="ancho">
      <div className="titulo">
        <div><p className="ruta"><span className="trazo"/>Gestión de camas</p>
          <h1>{vista === "plano" ? "Plano de camas" : "Resumen de unidades"}</h1>
          <p className="bajada">{vista === "plano" ? "Selecciona una cama para consultar su estado o simular un movimiento." : "Compara la capacidad de las unidades y revisa los movimientos de esta visita."}</p></div>
        {vista === "plano" && <label className="selector"><MapPin size={17}/><select aria-label="Unidad" value={unidad} onChange={e => abrirUnidad(e.target.value)}>
          {unidades.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select><ChevronDown size={15}/></label>}
      </div>
      <Indicadores camas={vista === "resumen" ? s.camas : camas}/>
      {vista === "plano" ? <div className="columnas">
        <section className="tarjeta mapa">
          <div className="mapa-titulo"><div><p className="etiqueta">Distribución de la unidad</p>
            <h2>{unidades.find(u => u.id === unidad)?.nombre}</h2></div>
            <div className="segmento" aria-label="Presentación del plano">
              <button aria-pressed={modo === "3d"} onClick={() => setModo("3d")}><Box size={15}/>3D</button>
              <button aria-pressed={modo === "lista"} onClick={() => setModo("lista")}><List size={15}/>Lista</button>
            </div></div>
          {modo === "3d" ? <Plano3D key={unidad} camas={camas} salas={salasUnidad} seleccion={id} onSelect={seleccionar}/> :
            <div className="lista-camas">{camas.map(c => <button key={c.id} aria-pressed={c.id === id}
              onClick={() => seleccionar(c.id)}><b>Cama {c.numero}</b><span>{salasUnidad.find(r => r.id === c.sala_id)?.nombre}</span>
              <span className="chip" style={colores(c.estado)}><i className="punto"/>{EC[c.estado].label}</span></button>)}</div>}
          <Leyenda/>
        </section>
        <aside className="tarjeta panel" ref={panel} aria-label="Detalle de unidad">
          {seleccionada ? <>
            <div className="panel-top"><p className="etiqueta"><BedDouble size={15}/>Detalle de cama</p>
              <button className="icono" aria-label="Cerrar detalle" onClick={() => setId(null)}><X size={17}/></button></div>
            <h2>Cama {seleccionada.numero}</h2>
            <p className="muted">{salasUnidad.find(r => r.id === seleccionada.sala_id)?.nombre} · {unidades.find(u => u.id === unidad)?.nombre}</p>
            <div aria-live="polite"><span className="chip actual" style={colores(seleccionada.estado)}><i className="punto"/>{EC[seleccionada.estado].label}</span></div>
            <div className="acciones"><h3>Siguiente movimiento</h3>
              {paso && <button className="primario" onClick={() => dispatch({tipo:"avanzar", id:seleccionada.id, anterior:seleccionada.estado})}>{paso.accion}<ArrowRight size={16}/></button>}
              {seleccionada.estado === "ocupada" && <button className="secundario" onClick={() => dispatch({tipo:"solicitar", id:seleccionada.id, anterior:seleccionada.estado})}><ArrowLeftRight size={15}/>Solicitar traslado</button>}
              {seleccionada.estado === "traslado_pendiente" && (destino ? <>
                <label className="destino">Cama de destino<select value={destino.id} onChange={e => setDestinoId(e.target.value)}>{destinos.map(c =>
                  <option key={c.id} value={c.id}>{unidades.find(u => u.id === c.unidad)?.nombre} · {c.numero}</option>)}</select></label>
                <button className="primario" onClick={() => dispatch({tipo:"trasladar", id:seleccionada.id, anterior:seleccionada.estado, destino:destino.id})}>Confirmar traslado<ArrowRight size={16}/></button>
              </> : <p className="muted">La otra unidad no tiene camas disponibles.</p>)}
            </div>
            <button className="enlace" onClick={() => setId(null)}>Ver todas las salas<ChevronRight size={15}/></button>
          </> : <>
            <p className="etiqueta"><Layers size={15}/>Directorio</p><h2>Salas de la unidad</h2>
            <p className="muted">{salasUnidad.length} salas · {camas.length} camas</p>
            <Directorio camas={camas} onSelect={seleccionar}/>
          </>}
        </aside>
      </div> : <div className="columnas resumen">
        <section className="tarjeta"><p className="etiqueta"><Layers size={15}/>Capacidad</p><h2>Unidades</h2>
          {unidades.map(u => { const grupo = s.camas.filter(c => c.unidad === u.id); const r = resumen(grupo);
            return <button key={u.id} className="unidad-resumen" onClick={() => abrirUnidad(u.id)}>
              <span className="unidad-linea"><b>{u.nombre}</b><ChevronRight size={18}/></span><Distribucion camas={grupo}/>
              <span className="unidad-linea"><span>{grupo.length} camas · {r.disponibles} disponibles</span><b>{r.porcentaje}% ocupación</b></span>
            </button>; })}
          <Leyenda/>
        </section>
        <section className="tarjeta" aria-live="polite"><p className="etiqueta"><Clock3 size={15}/>Esta visita</p><h2>Movimientos</h2>
          {s.movimientos.length ? <ol className="movimientos">{s.movimientos.map(m => <li key={m.id}><Check size={15}/>{m.texto}</li>)}</ol>
            : <p className="vacio"><MousePointer2 size={19}/>Los cambios que simules en el plano aparecerán aquí.</p>}
        </section>
      </div>}
      <footer><span><i className="senal"/>Simulación local · Los cambios duran esta visita</span>
        <button onClick={() => { dispatch({tipo:"reiniciar"}); abrirUnidad(unidades[0].id); setModo("3d"); }}><RotateCcw size={14}/>Reiniciar demo</button></footer>
    </main>
  </>;
}
