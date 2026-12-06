# Blog: investigación con Deep Research y bibliografía

Objetivo: que los artículos del blog se apoyen en **evidencia contrastada** y la citen. Google premia contenido útil y fiable (E-E-A-T), y una IA escribiendo sin fuentes no lo es. Este fichero es el flujo y el cuaderno de bitácora.

## Flujo (cada vez que se lance una investigación)

1. **Elegir tema.** Mejor los artículos con más tráfico (Search Console, Bing, analytics de Coolify) y los de salud.
2. **Copiar el prompt** de la sección "Plantilla" (o el ya rellenado de la cola) y pasárselo a Deep Research (Gemini). Gasta muchos usos: lanzarlo cuando haya cuota.
3. **Pegar el informe completo en la conversación con Claude.**
4. **Verificación** (Claude, desde el navegador del usuario): comprobar en PubMed que cada referencia existe y que título, revista y año coinciden. Leer los resúmenes para contrastar las cifras que sostienen el artículo. Lo que solo esté en un PDF (no se descarga sin permiso) se marca como no contrastado.
5. **Escribir el artículo solo con lo que figura en el informe y se ha verificado.** Separar:
   - lo medido en estudios,
   - la práctica habitual de entrenadores,
   - lo no demostrado (decirlo, no rellenar).
6. **Añadir sección `## Fuentes`** al final (ES) / `## Sources` (EN), con autor, título, revista, año y enlace a PubMed, más la línea `*Fuentes consultadas el <fecha>.*`
7. **Revisar las 5 afirmaciones con menos respaldo** que marque el informe. Quedan fuera del texto o con la etiqueta "opinión de entrenadores".
8. Build, enlaces internos, commit y PR.

## Reglas de bibliografía

- Solo referencias **comprobadas** (existen, coinciden título, revista y año). Nunca inventar ni completar de memoria.
- Preferir revisiones sistemáticas, metaanálisis, posicionamientos (ACSM, ISSN, OMS, NHS) y ensayos revisados por pares. Blogs, tiendas y redes no se citan como evidencia.
- Cada cifra del texto debe poder rastrearse a una fuente. Si no, se quita o se etiqueta como estimación.
- Dosis y consejos de salud: avisar de cuándo consultar a un profesional.
- Poner la fecha de consulta.

## Plantilla del prompt (sustituir `[TEMA]`)

```text
Actúa como un investigador de ciencias del deporte y fisioterapia. Necesito un informe de investigación riguroso sobre el tema [TEMA], que luego usaré como única base para escribir un artículo de blog para una app de entrenamiento con peso corporal (calistenia) dirigida a público general hispanohablante e inglés.

OBJETIVO
Reunir información verificable y contrastada. NO quiero información genérica ni de blogs de fitness: quiero lo que dicen las fuentes científicas y las organizaciones de referencia.

FUENTES (por orden de preferencia)
1. Revisiones sistemáticas y metaanálisis (PubMed, Cochrane, Google Scholar).
2. Posicionamientos y guías oficiales (ACSM, ISSN, NSCA, OMS, NHS, AHA, sociedades de medicina deportiva, Ministerio de Sanidad de España).
3. Estudios originales revisados por pares (ensayos controlados, estudios de cohortes), indicando tamaño de muestra y población.
4. Libros o manuales de entrenamiento de autores reconocidos, solo si citan evidencia.
Evita: blogs comerciales, tiendas de suplementos, foros, redes sociales y contenido sin autor ni referencias. Si usas una fuente de baja calidad, márcala como tal.

BÚSQUEDA
Busca en inglés y en español. Prioriza trabajos de los últimos 10 años, salvo que sean clásicos de referencia. Para cada estudio da el PMID o el DOI.

QUÉ NECESITO EN EL INFORME (en español)
1. Resumen de 5 a 8 líneas con las conclusiones principales.
2. Tabla de afirmaciones clave. Para cada una: afirmación, dato o cifra concreta, fuente (autor, año, revista o institución, enlace con PMID o DOI), tipo de evidencia (metaanálisis, ensayo, opinión experta...) y nivel de confianza (alto, medio, bajo).
3. Rangos y dosis recomendados (cantidades, frecuencia, tiempos), con la población a la que se aplican (principiantes, edad, sexo, condición médica).
4. Controversias y desacuerdos: qué es discutido y por qué, con las posturas de cada lado.
5. Mitos frecuentes y qué dice realmente la evidencia sobre ellos.
6. Riesgos, contraindicaciones y cuándo recomendar consultar a un profesional sanitario.
7. Lo que NO está demostrado o no hay evidencia suficiente. Dilo explícitamente en vez de rellenar el hueco.
8. Preguntas reales que se hace la gente sobre el tema (las de "otras preguntas de los usuarios" de Google), con su respuesta basada en evidencia.
9. Los 5 artículos que mejor posicionan en Google sobre este tema: qué cubren, qué les falta y qué ángulo podríamos aportar de más.
10. Lista completa de fuentes con enlace (PMID o DOI), ordenada por relevancia y separada por calidad.

REGLAS ESTRICTAS
- No inventes datos, cifras, estudios ni enlaces. Si no encuentras una cifra, escribe "no encontrado".
- Cada dato numérico debe llevar su fuente. Si una fuente solo lo menciona de pasada, dilo.
- Distingue entre correlación y causalidad, y entre estudios en deportistas y en población general.
- Si dos fuentes se contradicen, muéstralas ambas en lugar de elegir una.
- No des consejo médico personalizado.
- Al final, lista las 5 afirmaciones del informe con menos respaldo, para que las revise un humano.
```

## Hecho: proteína (2026-12-06) — siguiente en la cola: suplementos

Investigado con Deep Research y reescrito: `nutricion-calistenia-proteina` (14 fuentes verificadas en PubMed). El prompt de abajo se conserva como ejemplo de uso; el siguiente tema es suplementos (creatina, cafeína, vitamina D, omega-3): reutilizar la plantilla cambiando `[TEMA]`.

Pegar la plantilla y sustituir `[TEMA]` por esto, y añadir al final las preguntas concretas:

```text
[TEMA] = "ingesta de proteína en personas que entrenan fuerza con peso corporal (calistenia): cuánta proteína diaria se asocia con ganancias de masa magra y fuerza, cómo repartirla entre comidas, si importa el momento (ventana anabólica), cantidad por comida, calidad y fuente (animal frente a vegetal, leucina), déficit calórico y mantenimiento de músculo, personas mayores de 40 y 65 años, y seguridad (riñón, hueso)"

Preguntas concretas que quiero resolver con evidencia:
- ¿Cuál es el rango diario (g por kg de peso corporal) con mejor respaldo para ganar o mantener masa magra con entrenamiento de fuerza, y cómo cambia en déficit calórico?
- ¿Existe un máximo útil de proteína por comida o por toma? ¿Qué dice la evidencia sobre repartirla en 3, 4 o 5 comidas frente a concentrarla?
- ¿La "ventana anabólica" posentreno tiene respaldo? ¿Qué diferencia hay si el total diario es el mismo?
- ¿Hay diferencias de resultado entre proteína animal y vegetal cuando el total y la calidad son equivalentes? ¿Cuánta leucina o proteína por comida necesita una persona vegana?
- ¿Cuánta proteína se recomienda a mayores de 40 y de 65 años, y por qué (resistencia anabólica, sarcopenia)?
- ¿Qué se sabe de la seguridad de ingestas altas en personas sanas (función renal, salud ósea) y qué cautelas hay con enfermedad renal?
- ¿Qué respaldo tienen los suplementos de proteína (suero, vegetal) frente a comida real para el rendimiento y la masa magra?
```

## Cola de temas (por riesgo de datos flojos)

| Prioridad | Tema | Artículo |
|-----------|------|----------|
| ✅ | Proteína (hecho 2026-12-06) | `nutricion-calistenia-proteina` |
| 1 | Suplementos (creatina, cafeína, vitamina D, omega-3) | `suplementos-que-valen-la-pena` |
| 3 | Sueño y recuperación | `como-dormir-para-progresar` |
| 4 | Ayuno intermitente y entrenamiento | `ayuno-intermitente-calistenia` |
| 5 | Entrenar fuerza después de los 40 | `calistenia-despues-de-los-40` |
| 6 | Descanso entre series y volumen | `descanso-entre-series` |
| 7 | Entrenar hasta el fallo | `verdad-sobre-el-fallo` |
| 8 | Dominadas: progresión y lesiones de codo | `guia-definitiva-dominadas`, `dolor-antebrazo-codo-dominadas` |

Cuando haya datos de tráfico (Search Console, Bing, Coolify analytics), reordenar por los más visitados.

## Bitácora

| Fecha | Tema | Resultado |
|-------|------|-----------|
| 2026-12-06 | Pike push-ups y handstand push-up | Informe con Deep Research; guía reescrita con evidencia y 9 fuentes verificadas |
| 2026-12-06 | Proteína y entrenamiento de fuerza | Informe con Deep Research; artículo reescrito (1.800 palabras) con 14 fuentes verificadas. Del informe quedan fuera: cifras de mujeres 40-65, ajustes de leucina para veganos y la ventaja del huevo entero, por falta de respaldo; el informe las marcaba como lo menos respaldado |
| 2026-12-06 | Bibliografía base (sin Deep Research) | Fuentes verificadas en PubMed añadidas a nutrición, proteína, ayuno, suplementos, sueño, 40+, correr, pesas y gamificación. Son referencias de respaldo general: los artículos no se han reescrito a partir de un informe completo |

## Estado de la bibliografía en el blog

- **Con fuentes verificadas:** pike push-ups y proteína (informes completos), nutrición, ayuno, suplementos, sueño, calistenia después de los 40, calistenia y correr, gamificación, calistenia vs pesas.
- **Sin sección de fuentes todavía** (guías técnicas de ejercicios, basadas en práctica habitual de entrenadores): flexión, plancha, hollow body, tensión corporal, fondos (x2), pistol, muscle-up, psicología del muscle-up, front lever, orden de trucos, errores de principiantes, manual de inicio, calistenia en casa, viajar, pino, y los artículos anteriores a esta sesión. Para los de lesiones y progresiones (dominadas, muñeca, codo) conviene un informe de Deep Research antes de añadir fuentes.
