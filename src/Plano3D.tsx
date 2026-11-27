import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRightLeft, Ban, BedDouble, House, Lock, LogOut, Minus, Plus, RotateCw, Sparkles, Stethoscope, type LucideIcon } from "lucide-react";
import { EC, conOcupante, type Cama, type EstadoCama, type Sala } from "./escenario";
import s from "./Plano3D.module.css";

const BED_W = 38, BED_D = 70, BED_GAP = 26, PAD = 34, AISLE = 64, MAX_COLS = 8;
const ROOM_GAP = 14, CORR = 130, MARGIN = 36, WALL_T = 8, WALL_H = 44, RX = 58;

const PIN: Partial<Record<EstadoCama, LucideIcon>> = {
  egreso_pendiente: LogOut,
  aseo_terminal: Sparkles,
  reservada: Lock,
  traslado_pendiente: ArrowRightLeft,
  fuera_de_servicio: Ban,
};

type BedPos = { cama: Cama; x: number; y: number; headN: boolean };
type RoomPos = { sala: Sala; x: number; y: number; w: number; d: number; beds: BedPos[] };

// Salas a ambos lados de un pasillo central, balanceando el largo de cada ala
function layoutPlano(salas: Sala[], camas: Cama[]) {
  const base = salas.flatMap((sala) => {
    const cs = camas.filter((c) => c.sala_id === sala.id);
    if (!cs.length) return [];
    const cols = cs.length <= 3 ? cs.length : Math.min(Math.ceil(cs.length / 2), MAX_COLS);
    const rows = Math.ceil(cs.length / cols);
    return [{ sala, cs, cols, w: PAD * 2 + cols * BED_W + (cols - 1) * BED_GAP, d: PAD * 2 + rows * BED_D + (rows - 1) * AISLE }];
  });
  const alas: (typeof base)[] = [[], []];
  const largo = [0, 0];
  for (const r of base) {
    const i = largo[0] <= largo[1] ? 0 : 1;
    alas[i].push(r);
    largo[i] += r.w + ROOM_GAP;
  }
  const prof = alas.map((a) => Math.max(0, ...a.map((r) => r.d)));
  const W = Math.max(largo[0], largo[1], 260) - ROOM_GAP + MARGIN * 2;
  const corrY = MARGIN + prof[0];
  const D = corrY + CORR + prof[1] + MARGIN;
  const rooms: RoomPos[] = alas.flatMap((ala, i) => {
    let x = MARGIN + (W - MARGIN * 2 - (largo[i] - ROOM_GAP)) / 2;
    return ala.map((r) => {
      const room: RoomPos = {
        sala: r.sala, x, y: i === 0 ? corrY - r.d : corrY + CORR, w: r.w, d: r.d,
        beds: r.cs.map((cama, k) => {
          const row = Math.floor(k / r.cols);
          return { cama, x: PAD + (k % r.cols) * (BED_W + BED_GAP), y: PAD + row * (BED_D + AISLE), headN: row % 2 === 0 };
        }),
      };
      x += r.w + ROOM_GAP;
      return room;
    });
  });
  return { rooms, W, D, corrY };
}

// Proyección ortográfica idéntica a la del CSS: rotateX(RX) rotateZ(rz)
function proyectar(x: number, y: number, z: number, rz: number) {
  const a = (rz * Math.PI) / 180, t = (RX * Math.PI) / 180;
  const y1 = x * Math.sin(a) + y * Math.cos(a);
  return { x: x * Math.cos(a) - y * Math.sin(a), y: y1 * Math.cos(t) - z * Math.sin(t) };
}

const sombra = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, var(--primary))`;

function Box({ x, y, z = 0, w, d, h, color, topColor, topClass }: {
  x: number; y: number; z?: number; w: number; d: number; h: number; color: string; topColor?: string; topClass?: string;
}) {
  const ns = sombra(color, 90), ew = sombra(color, 78);
  return (
    <div className={s.box} style={{ left: x, top: y, width: w, height: d, transform: `translateZ(${z}px)` }}>
      <div className={`${s.face} ${topClass ?? ""}`} style={{ width: w, height: d, background: topColor ?? color, transform: `translateZ(${h}px)` }} />
      <div className={s.face} style={{ top: d, width: w, height: h, background: ns, transformOrigin: "top", transform: "rotateX(90deg)" }} />
      <div className={s.face} style={{ top: -h, width: w, height: h, background: ns, transformOrigin: "bottom", transform: "rotateX(-90deg)" }} />
      <div className={s.face} style={{ left: w, width: h, height: d, background: ew, transformOrigin: "left", transform: "rotateY(-90deg)" }} />
      <div className={s.face} style={{ left: -h, width: h, height: d, background: ew, transformOrigin: "right", transform: "rotateY(90deg)" }} />
    </div>
  );
}

// Siempre de frente a la cámara. `front` lo adelanta en profundidad (sin moverlo en pantalla) para que no lo tape la geometría.
function Billboard({ x, y, z, front, children }: { x: number; y: number; z: number; front?: boolean; children: ReactNode }) {
  return (
    <div className={s.bb} style={{ left: x, top: y, transform: `translateZ(${z}px) rotateZ(calc(var(--rz) * -1)) rotateX(calc(var(--rx) * -1))${front ? " translateZ(400px)" : ""}` }}>
      <div className={s.bbInner}>{children}</div>
    </div>
  );
}

function Cama3D({ b, sel, onSelect }: { b: BedPos; sel: boolean; onSelect: () => void }) {
  const { cama } = b;
  const cfg = EC[cama.estado] ?? EC.ocupada;
  const Icono = PIN[cama.estado];
  const almY = b.headN ? 11 : BED_D - 24;
  const vars = { "--c": cfg.color, "--c-bd": cfg.bd, "--c-bg": cfg.bg } as CSSProperties;
  return (
    <div role="button" tabIndex={0} aria-label={`Cama ${cama.numero}, ${cfg.label}`} aria-pressed={sel} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }} className={s.bed} style={{ left: b.x, top: b.y, width: BED_W, height: BED_D, ...vars }} onClick={(e) => { e.stopPropagation(); onSelect(); }}>
      <div className={`${s.bay} ${sel ? s.baySel : ""}`} style={{ transform: "translateZ(1px)" }} />
      <Box x={2} y={2} w={BED_W - 4} d={BED_D - 4} h={14} color="var(--surface-comp)"
        topClass={cama.estado === "fuera_de_servicio" ? s.hatch : cama.estado === "aseo_terminal" ? s.shimmer : undefined}
        topColor={cama.estado === "disponible" || cama.estado === "reservada" ? cfg.bg : undefined} />
      {/* cabecera en color de estado: legible desde cualquier ángulo de cámara */}
      <Box x={0} y={b.headN ? 0 : BED_D - 7} w={BED_W} d={7} h={34} color={cfg.color} />
      <Box x={8} y={almY} z={14} w={BED_W - 16} d={13} h={5} color="var(--surface-comp)" />
      {conOcupante(cama.estado) && (
        <>
          <Box x={3} y={b.headN ? 27 : 3} z={14} w={BED_W - 6} d={BED_D - 30} h={6} color={`color-mix(in srgb, ${cfg.color} 55%, var(--surface-comp))`} />
          <Billboard x={BED_W / 2} y={almY + 7} z={20}><div className={s.head} /></Billboard>
        </>
      )}
      <Billboard x={BED_W / 2} y={BED_D / 2} z={sel ? 58 : Icono ? 50 : 42} front>
        {sel ? (
          <>
            <div className={s.label}>
              {Icono ? <Icono size={15} /> : <BedDouble size={15} />}
              <div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 800, lineHeight: 1 }}>Cama {cama.numero}</div>
                <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>{cfg.label}</div>
              </div>
            </div>
            <div className={s.stem} style={{ "--c": "var(--primary)" } as CSSProperties} />
          </>
        ) : Icono ? (
          <>
            <div className={s.pin}><Icono size={13} />{cama.numero}</div>
            <div className={s.stem} />
          </>
        ) : (
          <div className={s.tag}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: cfg.color }} />
            {cama.numero}
          </div>
        )}
      </Billboard>
    </div>
  );
}

function Pared({ x, y, w, d, baja }: { x: number; y: number; w: number; d: number; baja: boolean }) {
  return <Box x={x} y={y} w={w} d={d} h={baja ? 7 : WALL_H} color="var(--surface-comp)" topColor="var(--primary)" />;
}

type Props = {
  salas: Sala[];
  camas: Cama[];
  seleccion: string | null;
  onSelect: (id: string) => void;
};

export default function Plano3D({ camas, salas, seleccion, onSelect }: Props) {
  const { rooms, W, D, corrY } = useMemo(() => layoutPlano(salas, camas), [salas, camas]);
  const [rz, setRz] = useState(-45);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ w: 800, h: 400 });
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);

  useLayoutEffect(() => {
    const el = viewport.current!;
    const resize = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    resize.observe(el);
    return () => resize.disconnect();
  }, []);

  const pts = [[0,0], [W,0], [W,D], [0,D]].flatMap(([x,y]) =>
    [0, WALL_H + 35].map(z => proyectar(x - W / 2, y - D / 2, z, rz)));
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const fit = Math.min((size.w - 42) / (Math.max(...xs) - Math.min(...xs)),
    (size.h - 58) / (Math.max(...ys) - Math.min(...ys)), 1.85);
  const scale = fit * zoom;
  const near = { s: Math.cos(rz * Math.PI / 180) > 0, n: Math.cos(rz * Math.PI / 180) < 0,
    w: Math.sin(rz * Math.PI / 180) < 0, e: Math.sin(rz * Math.PI / 180) > 0 };

  return (
    <div className={s.viewport} ref={viewport} aria-label="Plano isométrico de la unidad">
      <div className={s.stage}
        onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false }; }}
        onPointerMove={e => {
          const d = drag.current;
          if (!d || !(e.buttons & 1)) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (!d.moved && Math.hypot(dx, dy) < 6) return;
          d.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          setPan({ x: d.px + dx, y: d.py + dy });
        }}
        onClickCapture={e => {
          if (drag.current?.moved && e.detail > 0) e.stopPropagation();
          drag.current = null;
        }}
        onPointerCancel={() => { drag.current = null; }}>
        <div className={s.camera} style={{ transform: `translate(${pan.x}px, ${pan.y + 25 * scale}px) scale(${scale})` }}>
          <div className={s.scene} style={{ width: W, height: D, marginLeft: -W / 2, marginTop: -D / 2, "--rz": `${rz}deg` } as CSSProperties}>
{/* losa del piso */}
            <Box x={0} y={0} z={-16} w={W} d={D} h={16} color="var(--gray-200)" topColor="var(--gray-50)" />
            <div className={s.flat} style={{ left: MARGIN, top: corrY + CORR - 34, transform: "translateZ(1px)" }}>
              <div className={s.lane} style={{ width: W - MARGIN * 2 }} />
            </div>
            {/* estación de enfermería */}
            <Box x={W / 2 - 80} y={corrY + 34} w={160} d={26} h={28} color="var(--surface-comp)" topColor="var(--accent)" />
            <Billboard x={W / 2} y={corrY + 47} z={34} front>
              <div className={s.tag} style={{ fontSize: 11 }}><Stethoscope size={12} color="var(--accent)" />Estación de enfermería</div>
            </Billboard>

            {rooms.map((r) => (
              <div key={r.sala.id} className={s.room} style={{ left: r.x, top: r.y, width: r.w, height: r.d, transform: "translateZ(1px)" }}>
                <div className={s.roomFloor} />
                <div className={s.roomName} style={{ left: PAD, top: r.y < corrY ? r.d - PAD + 9 : WALL_T + 4 }}>
                  {r.sala.nombre} · {r.beds.length}
                </div>
                <Pared x={0} y={0} w={r.w} d={WALL_T} baja={near.n} />
                <Pared x={0} y={r.d - WALL_T} w={r.w} d={WALL_T} baja={near.s} />
                <Pared x={0} y={WALL_T} w={WALL_T} d={r.d - WALL_T * 2} baja={near.w} />
                <Pared x={r.w - WALL_T} y={WALL_T} w={WALL_T} d={r.d - WALL_T * 2} baja={near.e} />
                {r.beds.map((b) => (
                  <Cama3D key={b.cama.id} b={b} sel={b.cama.id === seleccion}
                    onSelect={() => onSelect(b.cama.id)} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className={s.controls} aria-label="Cámara">
        <button aria-label="Acercar" title="Acercar" disabled={zoom >= 2.5} onClick={() => setZoom(z => Math.min(2.5, z + 0.25))}><Plus size={16}/></button>
        <button aria-label="Alejar" title="Alejar" disabled={zoom <= 0.5} onClick={() => setZoom(z => Math.max(0.5, z - 0.25))}><Minus size={16}/></button>
        <button aria-label="Girar plano" title="Girar plano" onClick={() => setRz(r => r + 90)}><RotateCw size={16}/></button>
        <button aria-label="Encuadrar todo" title="Encuadrar todo" onClick={() => { setZoom(1); setRz(-45); setPan({ x: 0, y: 0 }); }}><House size={16}/></button>
      </div>
    </div>
  );
}
