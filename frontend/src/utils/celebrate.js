/** Confeti, salvo para quien ha pedido menos movimiento. Se descarga la primera vez que hace falta. */
export const celebrate = (options = {}) => import('canvas-confetti')
  .then(({ default: confetti }) => confetti({
    particleCount: 90, spread: 80, origin: { y: 0.6 }, zIndex: 300, disableForReducedMotion: true, ...options,
  }))
  .catch(() => {});
