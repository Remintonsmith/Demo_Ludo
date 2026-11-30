# Prototipo B · «Social»

**Idea:** reforzar lo que hace que Duolingo enganche: competir con otros, tener objetivos diarios y una pequeña economía de recompensas. Además, la tienda deja ver un **modelo de negocio** (freemium).

## Novedades

### 1. Ligas semanales
- 5 ligas: **Bronce → Plata → Oro → Zafiro → Diamante**. Empiezas en Plata.
- El ranking tiene una pestaña nueva, **Liga**, que ordena por la XP de **esta semana**.
- **Zona de ascenso** (los 3 primeros, en verde) y **zona de descenso** (los 2 últimos, en rojo), con líneas separadoras.
- Cabecera con la liga actual, la barra de las 5 ligas y la **cuenta atrás** hasta el domingo a medianoche.
- Te dice cuánta XP te falta para entrar en zona de ascenso.
- Cada lunes se cierra la semana: subes (+40 gemas), bajas o te quedas, y la XP semanal vuelve a 0.

### 2. Misiones diarias (pestaña nueva)
- Cada día salen **3 misiones** de una lista de 8 (completa 2 o 3 hábitos, cierra el día perfecto, completa uno antes de las 12:00, completa uno con hora, gana 40 XP, crea un hábito, anima a 2 amigos).
- El progreso se calcula en directo, con barras. Al completarlas, botón para **reclamar las gemas**.
- **Cofre diario**: al reclamar las 3, se abre un cofre de +25 gemas.
- En la pantalla Hoy hay un **resumen de misiones** que avisa cuando tienes alguna lista para reclamar.

### 3. Gemas y Tienda (pestaña nueva)
- Nueva moneda: **gemas** 💎, con chip en la cabecera. Se ganan con misiones, retos y ascensos.
- Artículos:
  - 🛡️ **Protector de racha** (50): si un día fallas, la racha no se pierde. Se gasta solo, máximo 2.
  - ⚡ **Doble XP 15 min** (30): cada hábito da el doble. Sale una barra dorada con la cuenta atrás.
  - 👑 **Marco dorado** (80): tu avatar brilla en el ranking.
  - 💎 **Pack de gemas con dinero real** (próximamente): idea de monetización para la presentación.

### 4. Amigos
- **Reto 1 contra 1 de 7 días**: gana quien cierre más días perfectos. Se ven los 7 días de cada uno y el premio es de 50 gemas. Al acabar empieza otro reto con otro amigo.
- **Actividad en directo**: lo que van haciendo tus amigos («Pablo ha completado Correr 5 km»). Cada ~20 s pasa algo nuevo y el ranking se mueve.
- Botón **👏 Animar** en cada actividad, que cuenta para la misión «Anima a 2 amigos».

### 5. Mejoras técnicas
- **Cola de avisos**, para que no se pisen los mensajes.
- Función `addXP()` que centraliza la XP (total, semanal y diaria) y aplica el Doble XP.
- Las misiones **no guardan contadores**: calculan su progreso a partir del estado, así nunca se desincronizan.
- **Migración de datos** guardados de versiones anteriores.

## Archivos tocados
- `index.html`: chip de gemas, barra de Doble XP, resumen de misiones, pestaña Liga en el ranking, sección Amigos, vistas Misiones y Tienda, y 4 pestañas abajo.
- `app.js`: bloque nuevo «PROTOTIPO B · Funciones nuevas», `renderRanking` reescrito con ligas y cambios en `closeDay` (protector, reto y cierre de semana).
- `styles.css`: bloque nuevo «PROTOTIPO B · Estilos nuevos».
