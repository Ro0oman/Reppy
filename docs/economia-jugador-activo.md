# Economía: que el jugador más activo siga teniendo motivos para jugar

Estudio del 2026-12-17. Solo análisis: no toca código. Task en `docs/auditoria-2026-07-tasks.md`.
Datos sacados de la BD de producción con consultas de solo lectura (`BEGIN READ ONLY`).
Sin nombres de usuario: el repo es público.

## Resumen

- Al jugador más activo **le sobran monedas para comprar todo lo que le falta del catálogo**:
  tiene unas 282.000 y lo que no tiene cuesta unas 259.000. Las monedas ya no le limitan nada;
  lo que le limita es la rotación del mercader diario.
- **No hay registro de monedas.** `coin_transactions` no recibe movimientos, así que no se puede
  medir cuánto entra y sale al día. Hay que arreglar eso antes de ajustar números.
- La propuesta: un sumidero que no se acaba y que da poder con tope (**forja de equipo**), una
  meta que premia entrenar (**apuesta de constancia semanal**) y el **prestigio** como meta
  cercana, que ya existe.

## 1. Datos

### Jugadores

| | Valor |
| --- | --- |
| Cuentas | 99 |
| Activas en 30 días (registraron reps) | 5 |
| Activas en 7 días | 4 |
| Mediana de monedas entre activos | 390 |
| Mediana de gemas entre activos | 1 |

La economía hoy es la de **un jugador** (y el segundo es la cuenta del propio desarrollador).
Cualquier cambio tiene que servirle a él sin romper la entrada de alguien nuevo con 390 monedas.

### El jugador más activo

| | Valor |
| --- | --- |
| Monedas | 282.430 |
| Gemas | 91 |
| Nivel | 17 (el primer prestigio pide nivel 20) |
| Prestigio | 0 |
| Objetos | 136 |
| Cofres sin abrir | 1 de nivel, 7 de jefe, 5 épicos |
| Entreno en 30 días | 6 días, 873 repeticiones, 1,24 M de daño |
| Cuenta desde | abril de 2026 |

Gemas en toda su vida: ha ganado 220 (misiones 106, ruleta 73, regalos de la tienda 40) y ha
gastado 129 en la tienda.

Ojo con el dato de entreno: **6 días de 30**. Puede que ya esté perdiendo el hábito, no solo que
le falten cosas que comprar.

### Lo que le queda del catálogo (sin exclusivos de prestigio)

| Rareza | Tiene | Total | Cuesta lo que falta |
| --- | --- | --- | --- |
| common | 31 | 32 | 350 |
| rare | 30 | 30 | — |
| especial | 28 | 30 | 3.500 |
| legendary | 36 | 51 | 45.000 |
| calistenico | 8 | 24 | 128.000 |
| cosmico | 2 | 8 | 82.500 |
| **Total** | | | **≈ 259.000** |

Por tipo le falta poco de todo: 8 armas, 7 armaduras, 3 cascos, 5 botas, 1 título, 4 fondos,
2 marcos. (Nota: existe la rareza `cosmico`, por encima de `calistenico`, que `CLAUDE.md` no recoge.)

### Por dónde salen hoy las monedas

| Sumidero | Precio | Límite |
| --- | --- | --- |
| Objetos del mercader diario | 100 – 15.000 | Solo lo que sale en la rotación del día |
| Cofre normal | 1.000 | Ninguno, pero da objetos que ya tiene |
| Congelar la racha | 250 | Semanal |

Por dónde entran (del código, sin registro real): repeticiones × 1 a 5 según el ejercicio
(`utils/rewards.js`), racha de 55 a 200 al día (`utils/stats.js`), misiones, cofres, ruleta y
jefes. Con 873 reps al mes, las repeticiones le dan unos pocos miles. **Su saldo es sobre todo
una reserva de antes del recorte de la racha**, no lo que gana ahora.

## 2. Diagnóstico

1. **Las monedas no valen nada para él.** Todo lo que puede comprar cuesta menos de lo que tiene.
   Ganar 200 monedas más no le cambia nada.
2. **El equipo está casi completo.** No hay un objeto siguiente que perseguir: le faltan unos pocos
   de cada tipo y solo puede esperar a que salgan en el mercader.
3. **Las metas que quedan son pocas y finitas.** Prestigio a 3 niveles, logros y bestiario. Bien,
   pero se acaban.
4. **No hay forma de medir.** Sin registro de monedas no se puede saber si un cambio funciona.

## 3. Opciones (sin monetización)

| Opción | Qué es | A favor | En contra |
| --- | --- | --- | --- |
| **A. Forja de equipo** | Mejorar un objeto de +1 a +5; cada nivel sube sus stats un poco y cuesta el doble que el anterior | Sumidero que no se acaba; muy del género; da algo que perseguir con cada pieza | Más poder: hay que ponerle tope y cuadrarla con la curva de daño (tasks 🩸) |
| **B. Apuesta de constancia** | «Apuesto 5.000 a que entreno 4 días esta semana»: si cumple, recupera 1,5×; si no, las pierde | Liga las monedas con entrenar, que es el objetivo de la app | Si pierde puede frustrar; el pago tiene que ser solo por entrenar de verdad |
| **C. Prestigio como meta** | Ya existe: el primer prestigio a nivel 20, con cosméticos exclusivos (PR #348) | Ya está hecho; solo falta que se vea | Es una meta, no un sumidero |
| **D. Aportar al jefe comunitario** | Gastar monedas en un cofre de la comunidad o en un bono de daño para todos | Sumidero social: lo que le sobra ayuda a los demás | Con 4 activos, poco efecto todavía |
| **E. Más contenido arriba** | Añadir objetos `cosmico` poco a poco | Sencillo | Se agota igual; cada objeto hay que diseñarlo |
| **F. Caducidad o tope de monedas** | Que las monedas se pierdan con el tiempo o no pasen de X | Arregla la inflación de golpe | Castiga al que más juega; descartado |

## 4. Recomendación

En este orden:

1. **Registro de monedas** (requisito). Escribir en `coin_transactions` cada entrada y salida
   (fuente, cantidad), como ya hace `gem_transactions`. Sin esto no se puede ajustar nada.
2. **Forja de equipo (A)** con tope +5 y coste ×2 por nivel. Con un precio base del 50 % del
   objeto, forjar a +5 una pieza `calistenico` de 10.000 cuesta 5.000 + 10.000 + 20.000 + 40.000 +
   80.000 = 155.000: absorbe su reserva en una o dos piezas y deja metas para el resto del equipo.
   El bono por nivel debe ser pequeño (por ejemplo +4 % de stats) para no romper la curva de daño.
3. **Apuesta de constancia (B)**, semanal y con un tope de apuesta. Es la opción que más ayuda a
   lo que de verdad falla: 6 días entrenados de 30.
4. **Hacer visible el prestigio (C)**. Ya hay aviso en el panel; basta con que la forja y la
   apuesta enseñen «te faltan N niveles para prestigiar».

D y E pueden esperar a que haya más jugadores activos. F descartada.

## 5. Cómo medir

- Semanal: saldo del jugador más activo, monedas que entran y salen por fuente (con el registro
  del paso 1) y días entrenados por semana.
- Funciona si en un mes **entrena más días por semana** (hoy ≈ 1,5) y su saldo deja de crecer
  sin control. Que gaste monedas no es el objetivo; que vuelva a entrenar, sí.
- No romper la entrada: la mediana de un jugador activo (390 monedas) no debe notar nada.

## Consultas usadas

Todas en una transacción `READ ONLY` contra la BD de producción:
saldos y top 10 de `users`, actividad de `reps` en 7 y 30 días, `gem_transactions` por fuente,
`user_items` frente a `items` (sin `is_exclusive`) por rareza y tipo, y precios de `items`.
