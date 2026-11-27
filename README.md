# Brújula · Gestión de camas

Brújula muestra qué camas pueden recibir un ingreso y cuáles siguen ocupadas, reservadas o en preparación. Esta edición de portafolio permite explorar el plano de dos unidades y simular cómo un movimiento modifica la disponibilidad de ambas.

**[Abrir la demo en GitHub Pages](https://nmfuenzalida.github.io/brujula-camas/)**

![Plano isométrico de la Unidad Horizonte con doce camas ficticias, sus estados y el directorio de salas](media/plano-de-camas.png)

## Prueba un traslado

1. En **Unidad Horizonte**, selecciona la cama **H-11**. Tiene un traslado pendiente.
2. Elige **R-01** como destino y pulsa **Confirmar traslado**. H-11 pasa a aseo y R-01 queda ocupada en **Unidad Ribera**.
3. Abre **Resumen** para ver el movimiento y la disponibilidad de las dos unidades. Vuelve a H-11 y pulsa **Finalizar aseo** para dejarla disponible.

También puedes seleccionar **H-01** y recorrer el ciclo de reserva, ingreso, egreso y aseo. **Reiniciar demo** recupera el escenario inicial.

## Cómo funciona

El plano isométrico combina componentes de React y transformaciones 3D de CSS. El directorio y la vista de lista ofrecen otra forma de seleccionar cada cama. Una transición de estado actualiza el plano, los indicadores y el historial de movimientos. En los traslados, las dos camas se actualizan juntas.

La ocupación se calcula sobre las camas operativas. Las camas con egreso o traslado pendiente siguen contando como ocupadas hasta que se concreta el movimiento.

## Datos de la demostración

Las 18 camas, sus identificadores, las salas y sus estados se crearon para esta demo. Los cambios se guardan en memoria mientras la página está abierta. La aplicación sirve sus recursos estáticos desde GitHub Pages y funciona íntegramente en el navegador.

## Ejecutar en local

Con Node.js 24, instala las dependencias e inicia Vite desde la raíz del repositorio.

```sh
npm ci
npm run dev
```

Para probar el sitio de producción, ejecuta `npm run build` y luego `npm run preview`. El flujo de GitHub Actions genera el sitio a partir de `main` y publica el contenido de `dist/`.
