// Setfellow · «Mi colección» en la web: entrar con el código del correo y ver lo que tienes.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const sb = createClient('https://yausoljfomnmcsgrgsxs.supabase.co', 'sb_publishable_HUkN4l5sXyGd2DktdMJQyg_12YYn27e', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'setfellow-web' },
});

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) n.append(k.nodeType ? k : String(k));
  return n;
};

const LANGS = {
  es: 'Español', en: 'Inglés', ja: 'Japonés', fr: 'Francés', de: 'Alemán', it: 'Italiano', pt: 'Portugués',
  'es-mx': 'Español (Latinoamérica)', ko: 'Coreano', 'zh-tw': 'Chino tradicional', 'zh-cn': 'Chino simplificado',
  th: 'Tailandés', id: 'Indonesio', nl: 'Neerlandés', pl: 'Polaco', ru: 'Ruso',
};
const INTL = ['en', 'es', 'fr', 'de', 'it', 'pt', 'es-mx', 'nl', 'pl', 'ru'];
const VARIANTS = { normal: '', reverse: 'Reverse holo', holo: 'Holo', firstEdition: '1.ª edición' };
const CONDITIONS = { MT: 'Mint', NM: '', EX: 'Excelente', GD: 'Buena', LP: 'Ligeramente jugada', PL: 'Jugada', PO: 'Mala' };
const norm = (l) => (l === 'pt-br' ? 'pt' : l);

// ── Entrar ────────────────────────────────────────────────────────────────

let email = '';
const show = (id) => {
  for (const s of ['cargando', 'entrar', 'codigo', 'coleccion']) $(s).hidden = s !== id;
};
const fail = (box, msg) => {
  $(box).textContent = msg || '';
  $(box).hidden = !msg;
};

function authMessage(e) {
  const m = (e?.message || '').toLowerCase();
  if (m.includes('signups not allowed') || m.includes('user not found'))
    return 'No hay ninguna cuenta con ese correo. Créala desde la app de Setfellow (Perfil → Crear cuenta o entrar).';
  if (m.includes('rate limit') || e?.status === 429) return 'Has pedido varios códigos seguidos. Espera un minuto y vuelve a intentarlo.';
  if (m.includes('expired') || m.includes('invalid') || m.includes('token'))
    return 'El código no es correcto o ha caducado. Revisa el último correo o pide uno nuevo.';
  if (m.includes('fetch') || m.includes('network')) return 'No hay conexión. Comprueba tu internet.';
  return e?.message || 'Algo ha fallado. Inténtalo de nuevo.';
}

$('form-correo').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  email = $('correo').value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('error-correo', 'Ese correo no parece válido.');
  fail('error-correo');
  $('enviar').disabled = true;
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  $('enviar').disabled = false;
  if (error) return fail('error-correo', authMessage(error));
  $('destino').textContent = email;
  $('codigo-input').value = '';
  show('codigo');
  $('codigo-input').focus();
});

$('form-codigo').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const token = $('codigo-input').value.replace(/\D/g, '');
  if (token.length < 6) return fail('error-codigo', 'Escribe las 6 cifras del correo.');
  fail('error-codigo');
  $('entrar-btn').disabled = true;
  const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  $('entrar-btn').disabled = false;
  if (error) return fail('error-codigo', authMessage(error));
  await load();
});
$('codigo-input').addEventListener('input', (ev) => {
  const v = ev.target.value.replace(/\D/g, '').slice(0, 6);
  ev.target.value = v;
  if (v.length === 6) $('form-codigo').requestSubmit();
});
$('otro-correo').addEventListener('click', () => show('entrar'));
$('salir').addEventListener('click', async () => {
  await sb.auth.signOut();
  show('entrar');
});

// ── Datos de las colecciones (nombres y totales) ──────────────────────────

let asian = null;
const intlSets = {};
async function setInfo(lang, setId) {
  const l = norm(lang);
  if (!INTL.includes(l)) {
    asian ??= await fetch('/cuenta-colecciones.json').then((r) => r.json()).catch(() => ({}));
    const m = asian[l]?.[setId];
    return m ? { name: m[0], en: m[1], total: m[2] } : { name: setId.toUpperCase() };
  }
  for (const api of [l, 'en']) {
    intlSets[api] ??= fetch(`https://api.tcgdex.net/v2/${api}/sets`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => Object.fromEntries(list.map((s) => [s.id, s])))
      .catch(() => ({}));
    const s = (await intlSets[api])[setId];
    if (s) return { name: s.name, total: s.cardCount?.official };
  }
  return { name: setId.toUpperCase() };
}

function imageUrl(base) {
  if (!base) return '';
  if (base.startsWith('https://images.scrydex.com')) return `${base}/medium`;
  if (base.startsWith('https://pokemoncard.co.kr')) return `${base}.webp?w=400`;
  if (base.startsWith('https://asia.pokemon-card.com')) return base;
  return `${base}/low.webp`;
}
function fallbackImage(img, base) {
  const en = base?.replace(/^(https:\/\/assets\.tcgdex\.net)\/(es|es-mx|fr|de|it|pt|pt-br)\//, '$1/en/');
  if (en && en !== base && !img.dataset.retry) {
    img.dataset.retry = '1';
    img.src = imageUrl(en);
  } else img.replaceWith(el('div', { class: 'sin-imagen' }, 'Sin imagen'));
}

// ── Cargar y pintar ──────────────────────────────────────────────────────

let state = { items: [], lang: 'todos', q: '', trade: false };

async function load() {
  show('cargando');
  const { data: s } = await sb.auth.getSession();
  const user = s.session?.user;
  if (!user) return show('entrar');
  const [p, c, f] = await Promise.all([
    sb.from('profiles').select('id, username, display_name').eq('id', user.id).maybeSingle(),
    sb.from('collections').select('items, value, value_currency, value_at, updated_at').eq('user_id', user.id).maybeSingle(),
    sb
      .from('friendships')
      .select('requester, addressee, req:profiles!friendships_requester_fkey(username, display_name), add:profiles!friendships_addressee_fkey(username, display_name)')
      .eq('status', 'accepted'),
  ]);
  if (p.error || c.error) {
    show('coleccion');
    $('contenido').replaceChildren(el('p', { class: 'error' }, 'No se ha podido cargar tu colección. Recarga la página.'));
    return;
  }
  const profile = p.data;
  const name = profile?.display_name || profile?.username || user.email;
  $('avatar').textContent = (name.trim()[0] || '?').toUpperCase();
  $('nombre').textContent = name;
  $('usuario').textContent = profile ? `@${profile.username} · ${user.email}` : user.email;
  show('coleccion');

  if (!profile) {
    $('contenido').replaceChildren(el('div', { class: 'caja' }, 'Termina de crear tu cuenta en la app: elige tu nombre de usuario en Perfil.'));
    return;
  }

  // Valor (lo calcula la app con los precios del día)
  const v = c.data?.value;
  if (v != null && c.data.value_currency) {
    $('valor').textContent = new Intl.NumberFormat('es-ES', { style: 'currency', currency: c.data.value_currency }).format(v);
    const at = new Date(c.data.value_at);
    $('valor-nota').textContent = `Calculado por la app el ${at.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las ${at.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}. Abre la app para actualizarlo.`;
  } else {
    $('valor').textContent = '—';
    $('valor-nota').textContent = 'Abre la app con tu cuenta para calcular el valor de tu colección.';
  }

  state.items = Object.values(c.data?.items ?? {}).filter((o) => o.quantity > 0);
  const friends = (f.data ?? []).map((r) => (r.requester === user.id ? r.add : r.req)).filter(Boolean);
  renderFriends(friends);
  renderStats();
  renderFilters();
  await renderSets();
}

function renderStats() {
  const items = state.items;
  const copies = items.reduce((n, o) => n + o.quantity, 0);
  const distinct = new Set(items.map((o) => `${o.cardId}|${norm(o.lang)}`)).size;
  const sets = new Set(items.map((o) => `${o.setId}|${norm(o.lang)}`)).size;
  const trade = items.filter((o) => o.forTrade || o.forSale).length;
  $('stats').replaceChildren(
    ...[
      [copies, 'cartas'],
      [distinct, 'distintas'],
      [sets, 'colecciones'],
      [trade, 'para cambio o venta'],
    ].map(([n, l]) => el('div', { class: 'stat' }, el('strong', {}, n.toLocaleString('es-ES')), el('span', {}, l))),
  );
}

function renderFriends(friends) {
  const box = $('amigos');
  if (!friends.length) {
    box.replaceChildren(el('p', { class: 'pequeno' }, 'Aún no tienes amigos en Setfellow. Añádelos desde la app (Perfil → Amigos).'));
    return;
  }
  box.replaceChildren(
    ...friends.map((p) =>
      el('span', { class: 'amigo' }, el('b', {}, p.display_name || p.username), ` @${p.username}`),
    ),
  );
}

function renderFilters() {
  const langs = [...new Set(state.items.map((o) => norm(o.lang)))];
  const chip = (code, label) =>
    el(
      'button',
      {
        type: 'button',
        class: `chip${state.lang === code ? ' on' : ''}`,
        onclick: () => {
          state.lang = code;
          renderFilters();
          renderSets();
        },
      },
      label,
    );
  $('idiomas').replaceChildren(...(langs.length > 1 ? [chip('todos', 'Todos'), ...langs.map((l) => chip(l, LANGS[l] || l))] : []));
}
$('buscar').addEventListener('input', (ev) => {
  state.q = ev.target.value.trim().toLowerCase();
  renderSets();
});
$('solo-cambio').addEventListener('change', (ev) => {
  state.trade = ev.target.checked;
  renderSets();
});

let renderId = 0;
async function renderSets() {
  const id = ++renderId;
  const box = $('contenido');
  const items = state.items.filter(
    (o) =>
      (state.lang === 'todos' || norm(o.lang) === state.lang) &&
      (!state.trade || o.forTrade || o.forSale) &&
      (!state.q || o.name.toLowerCase().includes(state.q) || String(o.localId).toLowerCase() === state.q.replace(/^#/, '')),
  );
  if (!state.items.length) {
    box.replaceChildren(el('div', { class: 'caja' }, 'Todavía no has guardado cartas en tu cuenta. Añádelas desde la app y aparecerán aquí.'));
    return;
  }
  if (!items.length) {
    box.replaceChildren(el('p', { class: 'pequeno' }, 'No hay cartas que coincidan.'));
    return;
  }
  const groups = new Map();
  for (const o of items) {
    const k = `${o.setId}|${norm(o.lang)}`;
    if (!groups.has(k)) groups.set(k, { setId: o.setId, lang: norm(o.lang), cards: [] });
    groups.get(k).cards.push(o);
  }
  const list = [...groups.values()];
  const infos = await Promise.all(list.map((g) => setInfo(g.lang, g.setId)));
  if (id !== renderId) return;
  const sections = list
    .map((g, i) => ({ ...g, info: infos[i] }))
    .sort((a, b) => a.info.name.localeCompare(b.info.name, 'es'))
    .map(({ cards, lang, info }) => {
      const distinct = new Set(cards.map((o) => o.cardId)).size;
      const pct = info.total ? Math.min(100, Math.round((distinct / info.total) * 100)) : null;
      cards.sort((a, b) => String(a.localId).localeCompare(String(b.localId), 'es', { numeric: true }));
      return el(
        'section',
        { class: 'set' },
        el(
          'div',
          { class: 'set-cab' },
          el('div', {}, el('h2', {}, info.name), el('p', { class: 'pequeno' }, [LANGS[lang] || lang, info.en && info.en !== info.name ? ` · ${info.en}` : ''].join(''))),
          el(
            'div',
            { class: 'set-progreso' },
            el('strong', {}, info.total ? `${distinct} / ${info.total}` : `${distinct}`),
            el('span', {}, pct !== null ? `${pct} %` : 'cartas'),
          ),
        ),
        pct !== null ? el('div', { class: 'barra' }, el('i', { style: `width:${pct}%` })) : null,
        el(
          'div',
          { class: 'cartas' },
          cards.map((o) => {
            const img = o.image ? el('img', { src: imageUrl(o.image), alt: o.name, loading: 'lazy' }) : el('div', { class: 'sin-imagen' }, 'Sin imagen');
            if (o.image) img.addEventListener('error', () => fallbackImage(img, o.image));
            const tags = [VARIANTS[o.variant], CONDITIONS[o.condition], o.forTrade ? 'Para cambio' : '', o.forSale ? (o.askingPrice ? `Venta ${o.askingPrice} €` : 'Para venta') : ''].filter(Boolean);
            return el(
              'figure',
              { class: 'carta' },
              el('div', { class: 'foto' }, img, o.quantity > 1 ? el('span', { class: 'copias' }, `×${o.quantity}`) : null),
              el('figcaption', {}, el('b', {}, `#${o.localId}`), ` ${o.name}`, tags.length ? el('small', {}, tags.join(' · ')) : null),
            );
          }),
        ),
      );
    });
  box.replaceChildren(...sections);
}

sb.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') show('entrar');
});
load().catch(() => show('entrar'));
