/** Small DOM helper: h('p.quiet', { onclick }, 'text', child). Text is always text. */
export function h(tag, props, ...kids) {
  if (props === null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = {}; }
  const [name, ...cls] = tag.split('.'), e = document.createElement(name);
  if (cls.length) e.className = cls.join(' ');
  apply(e, props); e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return e;
}
export function s(tag, props, ...kids) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag); apply(e, props || {}, true);
  e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return e;
}
function apply(e, props, svg) {
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, q] of Object.entries(v)) e.style.setProperty(p, q);
    else if (!svg && k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
}

// The hatchings geologists use for granite, sandstone, limestone and slate. They tell the
// four peoples apart without colour.
export const HATCH = [
  c => s('pattern', { id: c + '0', width: 14, height: 14, patternUnits: 'userSpaceOnUse' }, s('path', { d: 'M4 1v6M1 4h6M11 8v6M8 11h6', class: 'hatch' })),
  c => s('pattern', { id: c + '1', width: 9, height: 9, patternUnits: 'userSpaceOnUse' }, s('path', { d: 'M2 2.2h.01M6.5 6.7h.01', class: 'hatch dot' })),
  c => s('pattern', { id: c + '2', width: 22, height: 14, patternUnits: 'userSpaceOnUse' }, s('path', { d: 'M0 .5h22M0 7.5h22M5 .5v7M16 7.5v7', class: 'hatch' })),
  c => s('pattern', { id: c + '3', width: 16, height: 9, patternUnits: 'userSpaceOnUse' }, s('path', { d: 'M1 2.5h8M9 7h8', class: 'hatch' })),
];
export const hatches = id => s('defs', {}, HATCH.map(f => f(id)));
