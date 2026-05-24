/* ════════════════════════════════════════════════════════════
   CYBERNET IP SUBNET CALCULATOR — SCRIPT.JS
   Lógica completa: validación, cálculo de subredes, UI/UX
   ════════════════════════════════════════════════════════════ */

/* ══════════════════════════════════════════
   ESTADO GLOBAL
══════════════════════════════════════════ */
const state = {
  clase: null,         // 'A' | 'B' | 'C'
  locked: false,       // true cuando ya se generó
  toastTimer: null
};

/* ══════════════════════════════════════════
   REFERENCIAS DOM
══════════════════════════════════════════ */
const $  = id => document.getElementById(id);
const $q = s  => document.querySelector(s);

const panelIP     = $('panel-ip');
const panelResult = $('panel-result');
const panelTable  = $('panel-table');

const oct1 = $('oct1'), oct2 = $('oct2'), oct3 = $('oct3'), oct4 = $('oct4');
const numSubnets  = $('numSubnets');
const ipLive      = $('ip-live');

/* ══════════════════════════════════════════
   RELOJ HUD
══════════════════════════════════════════ */
function updateClock() {
  const now  = new Date();
  const pad  = n => String(n).padStart(2, '0');
  $('clock-display').textContent =
    `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}
setInterval(updateClock, 1000);
updateClock();

/* ══════════════════════════════════════════
   TOAST NOTIFICATION
   tipos: 'info' | 'success' | 'error' | 'warn'
══════════════════════════════════════════ */
const TOAST_ICONS = { info: '◈', success: '✔', error: '✖', warn: '⚠' };

function showToast(msg, type = 'info', duration = 3000) {
  const toast  = $('hud-toast');
  const msgEl  = $('hud-toast-msg');
  const iconEl = $('hud-toast-icon');

  // Limpiar timer previo
  if (state.toastTimer) clearTimeout(state.toastTimer);

  // Quitar clases de tipo
  toast.classList.remove('show', 'type-info', 'type-success', 'type-error', 'type-warn');

  // Forzar reflow para reiniciar animación de barra
  void toast.offsetWidth;

  msgEl.textContent  = msg;
  iconEl.textContent = TOAST_ICONS[type] || '◈';
  toast.classList.add('show', `type-${type}`);

  state.toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}

/* ══════════════════════════════════════════
   SELECCIÓN DE CLASE
══════════════════════════════════════════ */
const CLASS_RANGES = {
  A: { inicio: '0.0.0.0',   final: '127.255.255.255', oct1Min: 1,   oct1Max: 127 },
  B: { inicio: '128.0.0.0', final: '191.255.255.255', oct1Min: 128, oct1Max: 191 },
  C: { inicio: '192.0.0.0', final: '223.255.255.255', oct1Min: 192, oct1Max: 223 }
};

function selectClass(clase) {
  // No permitir cambiar si está bloqueado
  if (state.locked) {
    showToast('⛔ SISTEMA BLOQUEADO — Use ELIMINAR para reiniciar.', 'warn');
    return;
  }

  state.clase = clase;

  // Actualizar botones de clase
  ['A', 'B', 'C'].forEach(c => {
    const btn = $('btn' + c);
    btn.classList.toggle('active', c === clase);
  });

  // Mostrar rango
  const rng = CLASS_RANGES[clase];
  $('range-start').textContent = rng.inicio;
  $('range-end').textContent   = rng.final;

  // Limpiar campos y mostrar panel IP
  clearInputs();
  panelIP.style.display = '';
  panelIP.style.animation = 'panelIn .4s ease both';

  // Scroll suave al panel IP
  setTimeout(() => panelIP.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

  showToast(`CLASE ${clase} SELECCIONADA — Ingrese la dirección IP.`, 'info');
}

/* ══════════════════════════════════════════
   RESTRICCIÓN DE TECLADO (solo dígitos)
══════════════════════════════════════════ */
function bindInputs() {
  [oct1, oct2, oct3, oct4].forEach(inp => {
    // Solo dígitos
    inp.addEventListener('keydown', e => {
      const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','Tab'];
      if (!e.key.match(/^[0-9]$/) && !allowed.includes(e.key)) {
        e.preventDefault();
      }
    });
    // Eliminar cero inicial y actualizar preview
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '');
      if (inp.value.length > 1 && inp.value.startsWith('0')) {
        inp.value = inp.value.replace(/^0+/, '') || '0';
      }
      updateLiveIP();
    });
  });

  // numSubnets solo dígitos, max 2 chars
  numSubnets.addEventListener('keydown', e => {
    const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','Tab'];
    if (!e.key.match(/^[0-9]$/) && !allowed.includes(e.key)) {
      e.preventDefault();
    }
  });
  numSubnets.addEventListener('input', () => {
    numSubnets.value = numSubnets.value.replace(/\D/g, '');
    if (numSubnets.value.length > 2) numSubnets.value = numSubnets.value.slice(0, 2);
  });
}

/* ══════════════════════════════════════════
   LIVE IP PREVIEW
══════════════════════════════════════════ */
function updateLiveIP() {
  const v = (inp) => inp.value.trim() || '_';
  ipLive.textContent = `${v(oct1)}.${v(oct2)}.${v(oct3)}.${v(oct4)}`;
}

/* ══════════════════════════════════════════
   VALIDAR Y GENERAR
══════════════════════════════════════════ */
function verifyAndGenerate() {
  if (!state.clase) {
    showToast('⚠ Seleccione una clase IP primero.', 'warn');
    return;
  }

  // Validar octetos vacíos
  const fields = [oct1, oct2, oct3, oct4];
  const labels = ['Primer', 'Segundo', 'Tercer', 'Cuarto'];
  for (let i = 0; i < 4; i++) {
    if (fields[i].value.trim() === '') {
      showToast(`✖ ${labels[i]} octeto está vacío.`, 'error');
      fields[i].focus();
      return;
    }
  }

  // Parsear valores
  const n1 = parseInt(oct1.value, 10);
  const n2 = parseInt(oct2.value, 10);
  const n3 = parseInt(oct3.value, 10);
  const n4 = parseInt(oct4.value, 10);

  // Validar rango 0-255 octetos 2-4
  if (n2 < 0 || n2 > 255) { showToast('✖ Octeto 2 debe ser 0–255.', 'error'); oct2.focus(); return; }
  if (n3 < 0 || n3 > 255) { showToast('✖ Octeto 3 debe ser 0–255.', 'error'); oct3.focus(); return; }
  if (n4 < 0 || n4 > 255) { showToast('✖ Octeto 4 debe ser 0–255.', 'error'); oct4.focus(); return; }

  // Validar primer octeto según clase
  const rng = CLASS_RANGES[state.clase];
  if (n1 < rng.oct1Min || n1 > rng.oct1Max) {
    showToast(`✖ Clase ${state.clase}: primer octeto debe ser ${rng.oct1Min}–${rng.oct1Max}.`, 'error');
    oct1.focus();
    return;
  }

  // Validar número de subredes
  if (numSubnets.value.trim() === '') {
    showToast('✖ Ingrese el número de subredes (1–62).', 'error');
    numSubnets.focus();
    return;
  }

  const ns = parseInt(numSubnets.value, 10);

  if (isNaN(ns) || ns <= 0) {
    showToast('✖ Ingrese un número mayor a 0.', 'error');
    numSubnets.focus();
    return;
  }

  if (ns > 62) {
    showToast('✖ Máximo 62 subredes permitidas.', 'error');
    numSubnets.focus();
    return;
  }

  // ══ Calcular subredes ══
  const result = calcSubredes(n1, n2, n3, n4, ns, state.clase);

  if (!result.ok) {
    showToast('✖ ' + result.err, 'error');
    return;
  }

  // Mostrar resultados
  renderResults(result);

  // Bloquear UI
  lockUI();

  showToast('✔ SUBREDES GENERADAS CORRECTAMENTE', 'success', 4000);

  // Scroll hacia resultados
  setTimeout(() => panelResult.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
}

/* ══════════════════════════════════════════
   CÁLCULO DE SUBREDES
   Porta exactamente la lógica del código VB
══════════════════════════════════════════ */
function calcSubredes(ip1, ip2, ip3, ip4, numSubredes, clase) {

  // PASO 1: bits de subred (2^bits >= numSubredes)
  let bitsSubred = 0;
  for (let b = 1; b <= 8; b++) {
    if (Math.pow(2, b) >= numSubredes) { bitsSubred = b; break; }
  }

  if (bitsSubred > 6) {
    return { ok: false, err: 'Demasiadas subredes. Máximo 62.' };
  }

  // PASO 2: máscara del octeto subnetado
  let mascOcteto = 0;
  for (let b = 7; b >= (8 - bitsSubred); b--) {
    mascOcteto += Math.pow(2, b);
  }

  // PASO 3: salto
  const salto = 256 - mascOcteto;

  // PASO 4: hosts por subred
  const numHosts = Math.pow(2, 8 - bitsSubred) - 2;

  // PASO 5: CIDR base
  const cidrBase = clase === 'A' ? 8 : clase === 'B' ? 16 : 24;
  const cidr     = cidrBase + bitsSubred;

  // Máscara completa
  let mascStr;
  if      (clase === 'A') mascStr = `255.${mascOcteto}.0.0`;
  else if (clase === 'B') mascStr = `255.255.${mascOcteto}.0`;
  else                    mascStr = `255.255.255.${mascOcteto}`;

  // PASO 6: generar tabla de subredes
  const rows = [];
  let o1 = ip1, o2 = ip2, o3 = ip3, o4 = ip4;

  for (let i = 1; i <= numSubredes; i++) {
    let redBase, primerIP, ultimaIP, broadcast;

    if (clase === 'A') {
      redBase   = `${o1}.${o2}.0.0`;
      primerIP  = `${o1}.${o2}.0.1`;
      ultimaIP  = `${o1}.${o2 + salto - 1}.255.254`;
      broadcast = `${o1}.${o2 + salto - 1}.255.255`;
    } else if (clase === 'B') {
      redBase   = `${o1}.${o2}.${o3}.0`;
      primerIP  = `${o1}.${o2}.${o3}.1`;
      ultimaIP  = `${o1}.${o2}.${o3 + salto - 1}.254`;
      broadcast = `${o1}.${o2}.${o3 + salto - 1}.255`;
    } else {
      // Clase C
      redBase   = `${o1}.${o2}.${o3}.${o4}`;
      primerIP  = `${o1}.${o2}.${o3}.${o4 + 1}`;
      ultimaIP  = `${o1}.${o2}.${o3}.${o4 + salto - 2}`;
      broadcast = `${o1}.${o2}.${o3}.${o4 + salto - 1}`;
    }

    rows.push({ num: i, redBase, primerIP, ultimaIP, broadcast, mascara: `${mascStr} /${cidr}`, hosts: numHosts });

    // Avanzar al siguiente bloque
    if (clase === 'A') {
      o2 += salto;
      while (o2 > 255) { o2 -= 256; o1++; }
    } else if (clase === 'B') {
      o3 += salto;
      while (o3 > 255) { o3 -= 256; o2++; if (o2 > 255) { o2 = 0; o1++; } }
    } else {
      o4 += salto;
      while (o4 > 255) { o4 -= 256; o3++; if (o3 > 255) { o3 = 0; o2++; } }
    }
  }

  return {
    ok: true,
    ip:       `${ip1}.${ip2}.${ip3}.${ip4}`,
    mascStr,
    cidr,
    numHosts,
    salto,
    bitsSubred,
    mascLabel: `${mascStr} /${cidr}`,
    rows
  };
}

/* ══════════════════════════════════════════
   RENDERIZAR RESULTADOS
══════════════════════════════════════════ */
function renderResults(r) {
  // Cards resumen
  $('rc-ip-val').textContent    = r.ip;
  $('rc-mask-val').textContent  = r.mascStr;
  $('rc-cidr-val').textContent  = `/${r.cidr}`;
  $('rc-hosts-val').textContent = r.numHosts.toLocaleString();
  $('rc-salto-val').textContent = r.salto;
  $('rc-bits-val').textContent  = `${r.bitsSubred} bit${r.bitsSubred > 1 ? 's' : ''}`;

  panelResult.style.display = '';
  panelResult.style.animation = 'panelIn .5s ease both';

  // Tabla
  const tbody = $('table-body');
  tbody.innerHTML = '';

  r.rows.forEach((row, idx) => {
    const tr = document.createElement('tr');
    tr.style.animationDelay = `${idx * 35}ms`;
    tr.innerHTML = `
      <td>${row.num}</td>
      <td>${row.redBase}</td>
      <td>${row.primerIP}</td>
      <td>${row.ultimaIP}</td>
      <td>${row.broadcast}</td>
      <td>${row.mascara}</td>
      <td>${row.hosts.toLocaleString()}</td>
    `;
    tbody.appendChild(tr);
  });

  panelTable.style.display = '';
  panelTable.style.animation = 'panelIn .6s ease both';
}

/* ══════════════════════════════════════════
   BLOQUEAR UI
══════════════════════════════════════════ */
function lockUI() {
  state.locked = true;
  [oct1, oct2, oct3, oct4, numSubnets].forEach(el => el.disabled = true);
  $('btnVerify').disabled = true;
  ['A','B','C'].forEach(c => $('btn'+c).classList.add('disabled'));
}

/* ══════════════════════════════════════════
   RESETEAR TODO
══════════════════════════════════════════ */
function resetAll() {
  state.clase  = null;
  state.locked = false;

  // Limpiar clases activas
  ['A','B','C'].forEach(c => {
    const btn = $('btn'+c);
    btn.classList.remove('active', 'disabled');
  });

  // Rango
  $('range-start').textContent = '—';
  $('range-end').textContent   = '—';

  // Ocultar paneles
  panelIP.style.display     = 'none';
  panelResult.style.display = 'none';
  panelTable.style.display  = 'none';

  // Limpiar inputs
  clearInputs();

  // Limpiar tabla
  $('table-body').innerHTML = '';

  // Limpiar cards
  ['rc-ip-val','rc-mask-val','rc-cidr-val','rc-hosts-val','rc-salto-val','rc-bits-val']
    .forEach(id => $(id).textContent = '—');

  showToast(
    'SISTEMA REINICIADO — Si desea generar otra IP, seleccione una clase nuevamente.',
    'info',
    5000
  );

  // Scroll al top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function clearInputs() {
  [oct1, oct2, oct3, oct4].forEach(inp => {
    inp.value    = '';
    inp.disabled = false;
  });
  numSubnets.value    = '';
  numSubnets.disabled = false;
  $('btnVerify').disabled = false;
  updateLiveIP();
}

/* ══════════════════════════════════════════
   VIDEO BACKGROUND
══════════════════════════════════════════ */
function initVideo() {
  const video = $('bg-video');
  if (!video) return;
  video.muted  = true;
  video.volume = 0;
  // Intentar reproducir
  const playPromise = video.play();
  if (playPromise !== undefined) {
    playPromise.catch(() => {
      // Autoplay bloqueado: el fondo CSS animado ya está activo
    });
  }
}

/* ══════════════════════════════════════════
   INIT
══════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  bindInputs();
  initVideo();

  // Mensaje de bienvenida
  setTimeout(() => {
    showToast('◈ SISTEMA INICIALIZADO — Seleccione una clase IP para comenzar.', 'info', 4500);
  }, 600);
});
