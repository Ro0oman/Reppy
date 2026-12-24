# Pendientes

La lista corta de lo que queda por hacer. Cuando Roman pregunte «¿qué tenemos pendiente?», se responde
con esto, por orden. Al terminar algo se borra de aquí; lo nuevo se añade en su sección.
El detalle de las auditorías sigue en `auditoria-2026-07-tasks.md` (`⏸️` espera decisión, `👤` es de Roman).

## 1. Seguridad, tras desplegar la versión de diciembre de 2026 (Roman)

- [ ] Revisar los registros de acceso a `/api/profile/…`: hasta esta versión devolvía a cualquiera el hash
      de la contraseña, el email y las claves de Hevy de cada persona.
- [ ] Regenerar los tokens de Hevy y decidir si se obliga a cambiar las contraseñas.
- [ ] Sustituir por unas de prueba las claves reales que hay en el entorno de Claude en la nube.
- [ ] Poner en marcha las copias de seguridad (`backups.md`).

## 2. Funciones que faltan

- [ ] **Recuperar la contraseña** por email, y verificar el email al registrarse. Es lo primero: hoy quien
      la olvida pierde la cuenta. Necesita un servicio de envío de correo.
- [ ] **Página de privacidad** (qué se guarda, para qué y cómo borrarlo), enlazada en el pie y en el registro.
- [ ] **Notificaciones en el idioma de cada persona**: ahora sus textos solo están en español.

## 3. Por decidir (Roman)

- [ ] Los textos de SEO dicen seis atributos y cinco rarezas; la app tiene siete (falta Carisma) y seis
      (falta la cósmica). Están en `seoMeta.js`, `comparisons.js`, `fix-ssg-seo.js`, `llms.txt` y `faq_a9`.
- [ ] Economía: a quien más juega le sobran monedas (`economia-jugador-activo.md`).
- [ ] Los nombres de los objetos solo están en español.
- [ ] Los ejercicios que crea una persona los ven todas las demás.

## 4. Mejoras pequeñas

- [ ] 37 de las 46 portadas del blog se cargan desde Unsplash: traerlas al repo.
- [ ] Las horas y los días van con el reloj del servidor, no con el de cada persona.
- [ ] La tabla `notifications` crece sin límite: borrar las antiguas.
- [ ] El aviso para quien deja de entrenar solo sale el día 3, 7 o 14 exacto; si ese día falla, se pierde.
- [ ] Las pruebas de navegador de `/tests` son de antes del rediseño: rehacerlas o quitarlas.
- [ ] Sin probar todavía en un navegador real: el botón de Google y el permiso de notificaciones.
