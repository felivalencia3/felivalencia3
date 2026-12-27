// How a place gets its first name: somebody looks at it and says what they see.
// Each pattern has a condition that must be true of the actual place.

const LOOK_W = { black: 2.6, white: 2.4, red: 2.8, green: 1.6, grey: 1.4, blue: 1.3, brown: 1.1, bright: 1.5 };

/** Lists the names that would be honest for this feature, with how likely each is. */
export function ideas(f, ctx) {
  const { year, world, wave, neighbours, bigger, rng, peak } = ctx, out = [];
  // spec: a concept, { person }, { god } or { ref: feature }; gen: a concept or null
  const say = (w, spec, gen, extra = {}) => { if (w > 0) out.push({ w, spec, gen, ...extra }); };
  const looks = (w, gens) => f.look.forEach(l => gens.forEach(g => say(w * LOOK_W[l] / gens.length, l, g)));
  const early = wave === 0;

  switch (f.kind) {
    case 'river': {
      const g = f.size > 0.45 ? ['river', 'water'] : ['stream', 'water'], G = rng.pick(g);
      say(early ? 5 * f.size + 1.5 : 1.6, null, f.size > 0.45 ? rng.pick(['river', 'water']) : G);
      looks(1.2, g);
      f.look.forEach(l => say(LOOK_W[l] * 0.45, l, null));
      if (f.steep > 9) { say(2, 'swift', G); say(1.6, 'loud', G); say(1, 'rough', null); say(0.9, 'white', G); }
      if (f.steep < 4) { say(1.6, 'quiet', G); say(1, 'broad', G); }
      if (f.bend > 1.45) say(2.2, 'crooked', G);
      if (f.lakes) say(0.8, 'lake', G);
      if (f.len > 60) say(2, 'long', G);
      say(1, 'cold', G); say(0.9, 'stone', G); say(0.8, 'alder', G); say(0.6, 'oak', G); say(0.9, 'salmon', G); say(0.9, 'otter', G);
      say(1.7 * f.size + 0.2, { god: rng.int(0, 3) }, rng.chance(0.5) ? G : null);
      break;
    }
    case 'hill': {
      const tall = f.height > peak * 0.6, g = tall ? ['mountain', 'hill'] : ['hill', 'head'], G = rng.pick(g);
      say(f.isolated ? 3.4 : 1.4, null, rng.pick(['hill', 'head', tall ? 'mountain' : 'hill']));
      looks(1.15, g);
      if (f.rank < 3) { say(3, 'big', G); say(1.6, 'old', G); }
      if (tall) { say(1.8, 'high', G); say(1.6, 'mist', G); say(1.2, 'cold', G); }
      if (f.height > 850) say(2.6, 'snow', G);
      if (f.steep > 60) say(1.6, 'steep', G); else say(1.3, 'round', G);
      if (f.rank < 8) { say(1.6, { god: rng.int(0, 3) }, G); say(1, 'sun', G); }
      say(1.3, 'bald', G); say(1, 'heather', G); say(1, 'eagle', G); say(1, 'raven', G); say(0.8, 'deer', G); say(0.8, 'goat', G); say(0.7, 'wolf', G);
      say(0.8, 'wind', G); say(0.7, 'fire', G); say(0.7, 'stone', G); say(0.8, 'long', 'ridge');
      if (f.height < 260) { say(1, 'fort', G); say(1, 'sheep', G); say(0.6, 'oak', G); }
      break;
    }
    case 'upland': {
      const g = ['upland', 'moor', 'mountain'], G = rng.pick(g);
      say(2.4, null, G); looks(1, ['upland', 'moor']);
      for (const [c, w] of [['high', 2], ['long', 1.3], ['cold', 1.4], ['mist', 1.2], ['heather', 1.4], ['deer', 1.2], ['wind', 1], ['bald', 1], ['big', 1.2]]) say(w, c, G);
      break;
    }
    case 'lake': {
      const G = f.size > 0.4 ? 'lake' : rng.pick(['lake', 'pool']);
      say(2, null, G); looks(0.8, [G]);
      if (f.slim > 2.4) say(3, 'long', G); else say(1.2, 'round', G);
      for (const [c, w] of [['deep', 1.4], ['cold', 1.1], ['blue', 1.4], ['black', 1.2], ['reed', 0.9], ['quiet', 0.9], ['salmon', 0.8], ['moon', 0.6], ['stone', 0.5]]) say(w, c, G);
      say(1, { god: rng.int(0, 3) }, G);
      break;
    }
    case 'bay': {
      const G = f.closed > 0.7 ? rng.pick(['bay', 'harbour']) : 'bay';
      say(1.6, null, G); looks(0.6, [G]);
      for (const [c, w] of [['sand', 2], ['salt', 1], ['seal', 1.4], ['white', 0.8], ['wind', 0.8]]) say(w, c, G);
      if (f.R > 12) { say(2.2, 'big', G); say(1.8, 'broad', G); } else { say(1.4, 'little', G); say(1.2, 'quiet', G); }
      break;
    }
    case 'head': {
      const G = rng.pick(['head', 'nose']);
      say(1.8, null, G); looks(1.1, [G]);
      for (const [c, w] of [['long', 1.4], ['seal', 1.2], ['gull', 1.6], ['wind', 1.4], ['bald', 0.9], ['rough', 1], ['salt', 0.6]]) say(w, c, G);
      if (f.alt > 90) say(1.4, 'high', G);
      if (Math.abs(Math.cos(f.faces)) > 0.8) { say(0.9, 'sun', G); say(0.9, Math.cos(f.faces) > 0 ? 'east' : 'west', G); }
      break;
    }
    case 'isle': {
      const G = f.area < 34 ? rng.pick(['rock', 'island']) : 'island';
      say(1.2, null, G); looks(0.8, [G]);
      for (const [c, w] of [['seal', 2], ['gull', 2], ['sheep', 1.3], ['little', 1.4], ['green', 1], ['salt', 0.8], ['raven', 0.8], ['wind', 0.7]]) say(w, c, G);
      if (f.area > 200) say(2, 'big', G);
      break;
    }
    case 'land':
      say(2, null, 'island'); say(2, 'big', 'island'); say(1.4, 'green', 'island'); say(1.2, 'mist', 'island'); say(1, 'white', 'island'); say(1, 'west', 'island'); say(0.8, 'three', 'mountain'); say(1, 'high', 'island'); say(0.9, { god: 0 }, 'island');
      break;
    case 'town': {
      const S = rng.pick(['farm', 'farm', 'town', 'field']), river = f.river !== undefined && world.features[f.river].names?.length ? f.river : undefined;
      const person = () => ({ person: rng.int(0, 33) });
      if (f.atMouth && river !== undefined) say(5, { ref: river }, 'mouth');
      if (f.flow > 420 && f.flow < 4200) {
        if (river !== undefined) say(1.8, { ref: river }, 'ford');
        for (const [c, w] of [['stone', 0.8], ['cattle', 0.8], ['broad', 0.6], ['long', 0.4], ['horse', 0.5], ['deep', 0.3], ['alder', 0.3]]) say(w, c, 'ford');
        f.look.forEach(l => say(0.3 * LOOK_W[l], l, 'ford'));
      }
      if (year > -1500 && f.flow > 800) { say(1, null, 'bridge'); say(1, 'stone', 'bridge'); if (river !== undefined) say(1.5, { ref: river }, 'bridge'); }
      if (f.meets) say(2, null, 'meeting');
      say(early ? 1.6 : 3.4, person(), S); say(early ? 0.6 : 1.3, person(), 'hall'); say(1, person(), 'fort');
      say(1.6, f.tree, rng.pick(['farm', 'wood', 'field']));
      if (f.wet) { say(1, 'reed', 'marsh'); say(0.9, null, 'marsh'); say(0.8, 'marsh', 'farm'); }
      if (f.hill !== undefined && f.alt > 40) { say(1.6, null, 'fort'); say(1, 'high', 'fort'); say(0.8, 'high', S); if (world.features[f.hill].names?.length) say(0.9, { ref: f.hill }, S); }
      if (f.coastal) { say(1.4, null, 'harbour'); say(1.3, 'sand', 'harbour'); say(0.9, 'salt', S); say(0.8, 'big', 'harbour'); say(0.8, 'seal', 'harbour'); say(0.6, 'quiet', 'harbour'); }
      if (f.lake !== undefined && world.features[f.lake].names?.length) say(2.4, { ref: f.lake }, rng.pick(['farm', 'town', 'head']));
      if (f.isle) say(1.5, 'island', S);
      if (neighbours.foreign) say(1.7, 'stranger', rng.pick(['farm', 'town', 'fort', 'valley']));
      if (year > -1500 && f.place < 14) say(1.6, null, 'market');
      say(0.6, { god: rng.int(0, 3) }, 'shrine'); if (year > -1700) say(1.2, person(), 'shrine');
      if (f.names?.length) { say(1.2, 'old', rng.pick(['fort', 'town'])); say(1, 'new', S); }
      if (year > -2300) say(0.7, 'new', S);
      if (bigger) { const a = Math.atan2(f.y - bigger.y, f.x - bigger.x), d = Math.abs(Math.cos(a)) > 0.75 ? (Math.cos(a) > 0 ? 'east' : 'west') : Math.abs(Math.sin(a)) > 0.75 ? (Math.sin(a) > 0 ? 'south' : 'north') : null; if (d) say(1.1, d, S); }
      for (const [c, w] of [['sheep', 0.7], ['cattle', 0.7], ['horse', 0.5], ['goat', 0.4], ['boar', 0.3], ['stone', 0.5]]) say(w, c, rng.pick(['farm', 'field', 'valley']));
      if (f.place < 8) say(0.8, 'king', rng.pick(['farm', 'hall', 'town']));
      break;
    }
  }
  return out;
}
