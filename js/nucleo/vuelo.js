// vuelo.js — Camino de una partícula con gravedad `g` y freno del aire `fr`, en una sola cuenta: v es la velocidad al nacer y t el tiempo.
// Las dos expresiones valen igual en el sombreador (mundo/efectos.js) y en JavaScript: por eso se pueden probar.
export const CAMINO = 'fr<.001?(v-.5*g*t)*t:(v+g/fr)*(1.-exp(-fr*t))/fr-g*t/fr';
export const VELOCIDAD = 'fr<.001?v-g*t:(v+g/fr)*exp(-fr*t)-g/fr';
