'use strict';
const KEY = 'phones-v1';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let phones = [];
try { phones = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(phones)); } catch (e) { $('info').textContent = 'Storage is full. Delete a phone or save a backup.'; } };
const newId = () => 'PH-' + (crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now().toString(36) + Math.random().toString(36).slice(2, 5)).toUpperCase();
const time = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const clean = p => ({ id: String(p.id), name: String(p.name || 'Phone'), note: String(p.note || ''), todos: Array.isArray(p.todos) ? p.todos : [] });
phones = phones.map(clean);

function calc(expr) {
  const t = expr.match(/\d*\.?\d+|[-+*/]/g) || [];
  const num = () => t[0] === '-' ? (t.shift(), -num()) : Number(t.shift());
  const term = () => { let v = num(); while (t[0] === '*' || t[0] === '/') { const o = t.shift(), b = num(); v = o === '*' ? v * b : v / b; } return v; };
  let v = term();
  while (t.length) { const o = t.shift(), b = term(); v = o === '+' ? v + b : v - b; }
  return Number.isFinite(v) ? String(+v.toFixed(8)) : 'Error';
}

const apps = {
  Notes(p, body) {
    const a = el('textarea', { value: p.note, placeholder: 'Write a note' });
    a.oninput = () => { p.note = a.value; save(); };
    body.append(a);
  },
  Tasks(p, body) {
    const input = el('input', { placeholder: 'New task' });
    const list = el('div', { className: 'body' });
    const render = () => list.replaceChildren(...p.todos.map((t, i) => el('div', { className: 'row' },
      el('button', { textContent: t.text, className: t.done ? 'done' : '', onclick: () => { t.done = !t.done; save(); render(); } }),
      el('button', { textContent: '✕', ariaLabel: 'Delete task', style: 'flex:0', onclick: () => { p.todos.splice(i, 1); save(); render(); } }))));
    const add = () => { if (!input.value.trim()) return; p.todos.push({ text: input.value.trim(), done: false }); input.value = ''; save(); render(); };
    input.onkeydown = e => { if (e.key === 'Enter') add(); };
    body.append(input, el('button', { textContent: 'Add task', onclick: add }), list);
    render();
  },
  Calc(p, body) {
    const out = el('input', { readOnly: true });
    const pad = el('div', { className: 'pad' });
    for (const k of '789/456*123-0.=+') pad.append(el('button', { textContent: k, onclick: () => {
      out.value = k === '=' ? calc(out.value) : (out.value === 'Error' ? '' : out.value) + k;
    } }));
    body.append(out, pad, el('button', { textContent: 'Clear', onclick: () => { out.value = ''; } }));
  },
  Clock(p, body) { body.append(el('div', { className: 'big clock', textContent: time() })); },
  Timer(p, body) {
    const face = el('div', { className: 'big', textContent: '0 s' });
    let start = 0, id = 0;
    const btn = el('button', { textContent: 'Start', onclick: () => {
      if (id) { clearInterval(id); id = 0; btn.textContent = 'Start'; return; }
      start = Date.now(); btn.textContent = 'Stop';
      id = setInterval(() => { if (!face.isConnected) { clearInterval(id); return; } face.textContent = Math.floor((Date.now() - start) / 1000) + ' s'; }, 250);
    } });
    body.append(face, btn);
  },
  Settings(p, body) {
    const name = el('input', { value: p.name });
    name.oninput = () => { p.name = name.value; save(); };
    const del = el('button', { textContent: 'Delete this phone', onclick: () => {
      if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Tap again to delete'; return; }
      phones = phones.filter(x => x !== p); save(); draw();
    } });
    body.append('Phone name', name, 'ID: ' + p.id, del);
  }
};

function open(p, body, app) {
  body.replaceChildren();
  if (app) return apps[app](p, body);
  body.append(el('strong', { textContent: p.name }), el('small', { textContent: p.id }),
    el('div', { className: 'apps' }, ...Object.keys(apps).map(n => el('button', { textContent: n, onclick: () => open(p, body, n) }))));
}

function draw() {
  const q = $('search').value.toLowerCase();
  const list = phones.filter(p => (p.name + p.id).toLowerCase().includes(q));
  $('info').textContent = list.length ? list.length + ' of ' + phones.length + ' phones' : (phones.length ? 'No phone matches your search.' : 'Tap "Create new phone" to start.');
  $('grid').replaceChildren(...list.map(p => {
    const body = el('div', { className: 'body' });
    open(p, body);
    return el('section', { className: 'phone' }, el('div', { className: 'screen' },
      el('div', { className: 'bar' }, el('span', { className: 'clock', textContent: time() }), el('span', { textContent: p.id })),
      body, el('button', { textContent: 'Home', onclick: () => open(p, body) })));
  }));
}

$('add').onclick = () => { phones.push(clean({ id: newId(), name: 'Phone ' + (phones.length + 1) })); save(); $('search').value = ''; draw(); };
$('search').oninput = draw;
$('backup').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(phones)], { type: 'application/json' }));
  el('a', { href: url, download: 'phones-backup.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('restore').onchange = async e => {
  try {
    const data = JSON.parse(await e.target.files[0].text()).map(clean);
    const have = new Set(phones.map(p => p.id));
    phones.push(...data.filter(p => !have.has(p.id))); save(); draw();
  } catch (err) { $('info').textContent = 'That file is not a phone backup.'; }
  e.target.value = '';
};

let prompt_;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt_ = e; $('install').hidden = false; });
$('install').onclick = async () => { await prompt_.prompt(); $('install').hidden = true; };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
setInterval(() => document.querySelectorAll('.clock').forEach(c => { c.textContent = time(); }), 1000);

const ua = navigator.userAgent;
if (/CriOS/.test(ua) || (/Chrome\//.test(ua) && !/Edg|OPR|SamsungBrowser|; wv/.test(ua))) draw();
else { $('add').hidden = true; $('info').textContent = 'Please open this app in Google Chrome.'; }
