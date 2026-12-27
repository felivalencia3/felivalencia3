// Colours and lettering, for both themes. The four peoples take the colours that
// geological surveys give to granite, sandstone, limestone and slate. `fills` were searched
// for so that no two are close, in full colour (worst pair 15.5, OKLab x100) or to a
// colour-blind reader (10.0), while black or white lettering still reads on all of them.

export const INK = {
  light: {
    page: '#ffffff', sea: '#ffffff', shoal: ['#fbfdfd', '#f4f9f9', '#eaf3f3', '#dbeaea'], lining: ['#c4d9da', '#a9c9cb', '#8bb5b8', '#6c9fa4'], bare: '#ecebe6', bareLine: '#c9c7bd',
    coast: '#1f3b40', water: '#2c6f86', lake: '#b9dbe2', halo: 'rgba(255,255,255,0.86)', text: '#16211f', quiet: '#5a6664', sym: '#26312f',
    peoples: ['#d4655f', '#edbf4a', '#46a6b8', '#7a62ad'], fills: ['#ee938e', '#f3d588', '#83d1dd', '#b09ae8'], wash: 0.34, washTo: [255, 255, 255], names: ['#8f2422', '#6b4700', '#07505f', '#432e7c'],
    line: 'rgba(30,32,30,0.62)', shadow: [24, 30, 44], glow: [255, 255, 250], relief: 1, contour: 'rgba(40,38,30,0.17)', pick: '#111111', pickRing: '#ffffff',
    rocks: { granite: '#e58f86', slate: '#8d93b8', basalt: '#6f7f6a', redstone: '#d99a5b', chalk: '#d9e6a3', limestone: '#8fc0dc', greensand: '#8fbf86', clay: '#b9a1bd', grit: '#ddc79a' },
  },
  dark: {
    page: '#0f1a1a', sea: '#0f1a1a', shoal: ['#111d1d', '#142222', '#182a2a', '#1e3535'], lining: ['#213635', '#2a4443', '#355655', '#446c6a'], bare: '#3a403e', bareLine: '#58605d',
    coast: '#a9c4c2', water: '#8fc3d2', lake: '#1c3d47', halo: 'rgba(12,20,20,0.82)', text: '#e9efec', quiet: '#9aa9a5', sym: '#dfe7e3',
    peoples: ['#cc625c', '#c99a2e', '#3a98aa', '#7d66b3'], fills: ['#7f2c30', '#7b6200', '#006978', '#4d377d'], wash: 0.42, washTo: [14, 22, 24], names: ['#ffb9b1', '#ffdc8a', '#a4e4ef', '#d3c4ff'],
    line: 'rgba(235,240,235,0.5)', shadow: [4, 8, 14], glow: [255, 250, 235], relief: 0.8, contour: 'rgba(230,235,220,0.13)', pick: '#ffffff', pickRing: '#0f1a1a',
    rocks: { granite: '#a5544d', slate: '#565d8a', basalt: '#46553f', redstone: '#9c6631', chalk: '#8d9a55', limestone: '#48809f', greensand: '#4e8146', clay: '#7a5f80', grit: '#97824f' },
  },
};
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const css = c => `rgb(${c.map(Math.round).join(',')})`;
export const washOf = (pal, i) => rgb(pal.fills[i]);

export const SERIF = '"Gentium Plus","Gentium Book Plus",Gentium,"Charis SIL",Georgia,"Times New Roman",serif';
export const SANS = '"Alegreya Sans","Gill Sans",Optima,Candara,"Segoe UI",sans-serif';
