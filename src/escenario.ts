export const EC = {
  disponible: { label: "Disponible", color: "#187a56", bg: "#e9f8ef", bd: "#8cd8b2" },
  ocupada: { label: "Ocupada", color: "#315fc2", bg: "#edf3ff", bd: "#9db9f1" },
  egreso_pendiente: { label: "Egreso pendiente", color: "#b85b19", bg: "#fff3e6", bd: "#efbc88" },
  aseo_terminal: { label: "En aseo", color: "#087a99", bg: "#e7f7fc", bd: "#93d9e9" },
  reservada: { label: "Reservada", color: "#7852aa", bg: "#f4edfd", bd: "#cbb2e8" },
  traslado_pendiente: { label: "Traslado pendiente", color: "#976b12", bg: "#fff7dc", bd: "#e9d187" },
  fuera_de_servicio: { label: "Fuera de servicio", color: "#a34450", bg: "#fff0f2", bd: "#e6b3b9" },
} as const;

export type EstadoCama = keyof typeof EC;
export type Cama = { id: string; numero: string; sala_id: string; unidad: string; estado: EstadoCama };
export type Sala = { id: string; nombre: string; unidad: string };
type Definicion = { id: string; nombre: string; salas: { nombre: string; estados: EstadoCama[] }[] };

// Cada fila fue compuesta para mostrar el escenario de la demo.
export const unidades: Definicion[] = [
  { id: "H", nombre: "Unidad Horizonte", salas: [
    { nombre: "Alba", estados: ["disponible", "ocupada", "aseo_terminal"] },
    { nombre: "Brisa", estados: ["ocupada", "egreso_pendiente", "ocupada"] },
    { nombre: "Cielo", estados: ["reservada", "disponible", "ocupada"] },
    { nombre: "Luz", estados: ["ocupada", "traslado_pendiente", "disponible"] },
  ] },
  { id: "R", nombre: "Unidad Ribera", salas: [
    { nombre: "Junco", estados: ["disponible", "ocupada", "ocupada"] },
    { nombre: "Sauce", estados: ["aseo_terminal", "fuera_de_servicio", "disponible"] },
  ] },
];

export const salas: Sala[] = unidades.flatMap(u =>
  u.salas.map(s => ({ id: u.id + "-" + s.nombre, nombre: "Sala " + s.nombre, unidad: u.id }))
);

export const camasIniciales: Cama[] = unidades.flatMap(u => {
  let secuencia = 0;
  return u.salas.flatMap(s => s.estados.map(estado => {
    const numero = u.id + "-" + String(++secuencia).padStart(2, "0");
    return { id: numero, numero, sala_id: u.id + "-" + s.nombre, unidad: u.id, estado };
  }));
});

export function conOcupante(estado: EstadoCama) {
  return estado === "ocupada" || estado === "egreso_pendiente" || estado === "traslado_pendiente";
}

export function resumen(camas: Cama[]) {
  const contar = (e: EstadoCama) => camas.filter(c => c.estado === e).length;
  const operativas = camas.length - contar("fuera_de_servicio");
  const ocupadas = camas.filter(c => conOcupante(c.estado)).length;
  return { operativas, ocupadas, porcentaje: operativas ? Math.round(100 * ocupadas / operativas) : 0,
    disponibles: contar("disponible"), reservas: contar("reservada"), aseo: contar("aseo_terminal") };
}

export type Paso = { estado: EstadoCama; accion: string };
export const pasos: Partial<Record<EstadoCama, Paso>> = {
  disponible: { estado: "reservada", accion: "Reservar cama" },
  reservada: { estado: "ocupada", accion: "Confirmar ingreso" },
  ocupada: { estado: "egreso_pendiente", accion: "Preparar egreso" },
  egreso_pendiente: { estado: "aseo_terminal", accion: "Iniciar aseo" },
  aseo_terminal: { estado: "disponible", accion: "Finalizar aseo" },
  fuera_de_servicio: { estado: "disponible", accion: "Habilitar cama" },
};
