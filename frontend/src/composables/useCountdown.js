import { onScopeDispose, ref } from 'vue';

/**
 * Cuenta atrás a partir de los segundos que quedan según el servidor.
 *
 * No parte de la fecha de inicio: con el reloj del móvil adelantado, un duelo recién empezado
 * aparecía como acabado. Mide tiempo real, así que tampoco se retrasa si el navegador frena
 * los temporizadores en segundo plano.
 *
 * @param {() => void} [onEnd] al llegar a cero
 */
export function useCountdown(onEnd) {
  const secondsLeft = ref(0);
  let deadline = 0;
  let timer = null;

  const stop = () => {
    clearInterval(timer);
    timer = null;
  };

  const tick = () => {
    secondsLeft.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (secondsLeft.value > 0) return;
    stop();
    onEnd?.();
  };

  const start = (seconds) => {
    stop();
    deadline = Date.now() + seconds * 1000;
    timer = setInterval(tick, 500);
    tick();
  };

  onScopeDispose(stop);
  return { secondsLeft, start, stop };
}
