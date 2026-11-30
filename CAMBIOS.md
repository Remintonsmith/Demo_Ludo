# Prototipo A · «Progreso»

**Idea:** que el usuario *vea* su progreso a largo plazo y tenga motivos para volver aunque no le importe competir. Es el enfoque de apps como Habitica o Streaks.

## Novedades

### 1. Niveles
- La XP se convierte en un **nivel** (fórmula: nivel L a partir de `25·L·(L+1)` XP, es decir 50, 150, 300, 500, 750…).
- En la cabecera hay un chip con el nivel y un **anillo de progreso** hasta el siguiente.
- Al subir de nivel aparece una **pantalla de celebración** con confeti y un título (Novato → Aprendiz → Constante → Disciplinado → Imparable → Maestro → Leyenda).
- 💡 **Para la demo:** con los datos de ejemplo estás a 20 XP del nivel 4, así que con marcar 2 hábitos subes de nivel delante de todos.

### 2. Pestaña nueva: Perfil
- **Tarjeta de nivel** con barra de XP.
- **6 estadísticas**: racha actual, mejor racha, hábitos hechos, % de cumplimiento en 30 días, días perfectos y logros.
- **Mapa de calor de 12 semanas** (estilo GitHub): cada casilla es un día y su color depende de cuánto cumpliste. El día de hoy va marcado.
- **Consejo automático**: calcula tu mejor día de la semana y el que más te cuesta.
- **Estadísticas por hábito**: racha individual y % de cumplimiento de cada uno, con barra del color de su categoría.
- **Logros**: cuadrícula con los conseguidos y los bloqueados.
- **Apariencia**: elegir tema Automático / Claro / Oscuro.

### 3. Logros (15 insignias)
Se desbloquean solos y avisan con una notificación: Primer paso, Día perfecto, En marcha (racha 3), Una semana (7), Un mes entero (30), Centenario (100 hábitos), Quinientos, Coleccionista (5 hábitos), Equilibrio (4 categorías), Madrugador (antes de las 9:00), Búho (después de las 23:00), Rescate (salvar una racha congelada), Nivel 5, Mil XP y Medio centenar (50 días perfectos).

### 4. Categorías
- Cada hábito tiene una categoría con emoji y color: 💧 Salud, 🧘 Mente, 📚 Estudio, 🏃 Deporte, ⭐ Otro.
- Al crear un hábito se elige la categoría.
- Cada tarjeta lleva una **banda de color** a la izquierda.
- **Filtros** encima de la lista (Todos / Salud / Mente…), con el número de hábitos de cada una.

### 5. Editar hábitos
- Botón ✏️ en cada hábito: abre un diálogo para cambiar nombre, hora límite y categoría.

### 6. Mejoras técnicas
- **Cola de avisos**: antes, si saltaban dos avisos a la vez, el segundo tapaba al primero. Ahora salen uno detrás de otro.
- **Migración de datos**: si alguien tenía datos guardados de antes, se completan con los campos nuevos sin perder nada.
- Historial de ejemplo generado con una **semilla fija**, para que la demo se vea siempre igual.

## Archivos tocados
- `index.html`: chip de nivel, filtros, selector de categoría, vista Perfil, pestaña Perfil, pantalla de nivel y diálogo de edición.
- `app.js`: bloque nuevo «PROTOTIPO A · Funciones nuevas» y pequeños cambios en `seed`, `load`, `closeDay`, `render` y el clic de los hábitos.
- `styles.css`: bloque nuevo «PROTOTIPO A · Estilos nuevos».
