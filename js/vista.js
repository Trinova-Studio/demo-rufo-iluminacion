/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Aplica las opciones de «Ver mejor» antes de pintar */
try { const a = JSON.parse(localStorage.getItem('rufo-vista') || '{}'); for (const k of ['grande', 'contraste', 'quieto']) if (a[k]) document.documentElement.dataset[k] = 'si'; } catch { }
