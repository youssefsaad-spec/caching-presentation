/* Caching Guide – content + scene scripts. Each step = side-panel text + an animated scene. */
(() => {
const PAPER = '#f9f2e8', GREEN = '#cfe3b2', RED = '#f6cfc7', AMBER = '#fbe5bd', BLUE = '#d6e5f9';
const chip = (id, x, y, w, text, fill = PAPER, o = {}) =>
  `<g id="${id}" class="fade ${o.hidden ? 'hidden' : ''}" transform="translate(${x} ${y})"><g class="in"><rect id="${id}-r" x="${-w / 2}" y="-15" width="${w}" height="30" rx="9" fill="${fill}" style="stroke:var(--ink);filter:drop-shadow(1.5px 2.5px 0 var(--ink))" stroke-width="2" ${o.dash ? 'stroke-dasharray="5 4"' : ''}/><text id="${id}-t" text-anchor="middle" y="5" font-size="${o.fs || 12.5}" font-weight="700" fill="#1d1b18">${text}</text></g></g>`;
const tl = (l, v, t, o = {}) => ({ l, v, t, ...o });

/* shared layouts ---------------------------------------------------- */
const LA = (extra = {}) => ({
  user: { k: 'users', x: 125, y: 345, r: 80, label: '20,000 users' },
  server: { k: 'cube', x: 410, y: 345, w: 62, color: 'blue', icon: 'server', label: 'App', sub: 'Server', r: 66 },
  cache: { k: 'cube', x: 410, y: 170, w: 58, color: 'green', icon: 'zap', label: 'Cache', sub: 'in memory', r: 62 },
  db: { k: 'cyl', x: 770, y: 345, w: 52, label: 'database', r: 62, lx: 0, ly: 74 },
  ...extra
});
const LA_EDGES = [['user', 'server'], ['server', 'cache'], ['server', 'db']];
const LC = () => ({
  user: { k: 'users', sm: 1, x: 105, y: 330, r: 62, label: 'Users' },
  app: { k: 'cube', x: 320, y: 330, w: 54, color: 'blue', icon: 'server', label: 'App', r: 60 },
  cache: { k: 'cube', x: 545, y: 330, w: 54, color: 'green', icon: 'zap', label: 'Cache', r: 60 },
  db: { k: 'cyl', x: 790, y: 330, w: 48, label: 'database', r: 58, lx: 0, ly: 76 }
});
const LC_EDGES = [['user', 'app'], ['app', 'cache'], ['cache', 'db']];

async function missFlow(c, ms = 1500) {
  await c.hop('user', 'server', 'req', ms);
  await c.hop('server', 'cache', 'req', ms);
  await c.hop('cache', 'server', 'miss', ms);
  await c.hop('server', 'db', 'req', ms);
  await c.hop('db', 'server', 'res', ms);
  await c.hop('server', 'cache', 'fill', ms);
  await c.hop('server', 'user', 'res', ms);
}
async function hitFlow(c, ms = 1100) {
  await c.hop('user', 'server', 'req', ms);
  await c.hop('server', 'cache', 'req', ms);
  await c.hop('cache', 'server', 'res', ms);
  await c.hop('server', 'user', 'res', ms);
}

/* item list scene (steps 4 and 5) ---------------------------------- */
function itemRows(items) {
  return items.map((it, i) => `<g id="it${i}" class="fade hidden" transform="translate(48 ${100 + i * 66})"><g id="it${i}-in">
    <rect id="it${i}-r" width="420" height="54" rx="11" fill="${PAPER}" style="stroke:var(--ink);filter:drop-shadow(1.5px 2.5px 0 var(--ink))" stroke-width="2"/>
    <text x="16" y="23" font-size="14" font-weight="700" fill="#1d1b18">${it[0]}</text>
    <text x="16" y="42" font-size="11.5" fill="#5f584f">${it[1]}</text>
    <g id="it${i}-v" class="fade hidden" transform="translate(352 27)"><rect x="-56" y="-14" width="112" height="28" rx="14" id="it${i}-vr" fill="${GREEN}" style="stroke:var(--ink)" stroke-width="2"/><text id="it${i}-vt" text-anchor="middle" y="5" font-size="12" font-weight="800" fill="#1d1b18"></text></g></g></g>`).join('');
}
function listScene(items, good) {
  return async c => {
    let n = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      c.cap(it[0] + ': ' + it[3]);
      c.show('it' + i);
      c.m(0, { v: it[2][0], t: it[2][0] === 'rarely' || it[2][0] === 'almost never' ? 'warn' : 'good' });
      c.m(1, { v: it[2][1], t: it[2][1] === 'constantly' || it[2][1] === 'often' ? 'bad' : 'good' });
      c.m(2, { v: it[2][2], t: it[2][2] === 'yes' ? 'good' : 'bad' });
      await c.wait(2600);
      c.m(3, { v: good ? 'cache it' : 'skip it', t: good ? 'good' : 'bad' });
      c.text('it' + i + '-vt', good ? 'Cache it' : 'Skip it');
      c.fill('it' + i + '-vr', good ? '#b2d491' : '#f2a49b');
      c.show('it' + i + '-v');
      if (good) {
        await c.fly([300, 127 + i * 66], [700, 240], 'fill', 1800);
        n++; c.text('cnt-t', 'stored in cache: ' + n); c.pop('n-cache-b'); c.pop('cnt');
      } else {
        c.cls('it' + i + '-in', 'shake');
        c.fill('it' + i + '-r', '#f9dcd6');
        n++; c.text('cnt-t', 'kept out of cache: ' + n); c.pop('cnt');
      }
      await c.wait(1500);
      c.cls('it' + i + '-in', '', 'shake');
    }
    c.cap(good ? 'Read a lot + changes a little = great for a cache.' : 'If old data can cause harm or waste, skip the cache.');
    await c.wait(3500);
  };
}

/* table scenes (steps 6 and 9) ------------------------------------- */
const rowsHtml = (cols, rows) => rows.map((r, i) => `<div class="tr" id="tr${i}" style="grid-template-columns:${cols}">${r.map((cell, j) => `<div class="${j ? '' : 'cell'}">${cell}</div>`).join('')}</div>`).join('');

/* ===================================================================== */
const topics = [
  { name: 'Cache Fundamentals', color: '#e6c58a' },
  { name: 'When to Use It', color: '#7fc278' },
  { name: 'Cache Types', color: '#a58be0' },
  { name: 'Invalidation', color: '#6aa8e0' },
  { name: 'Stampede & Lock', color: '#e5788f' }
];

const steps = [
/* 1 ------------------------------------------------------------------ */
{ topic: 0, name: 'Without a cache', short: 'No cache', tag: ['problem', 'Problem'],
  title: 'Every page hits the database',
  p: ['Imagine an online shop with <b>20,000 visitors</b>. Each visitor opens a product page.', 'Every page asks the database for the same things: name, price, photo. The database gets tired, and pages get slow.'],
  pc: { cons: ['Database is busy (92% load).', 'High response time (450 ms).', 'No cache hits: every request reads the database.', 'Gets worse as more users arrive.'] },
  metrics: [tl('Response time', 450, 'warn', { ic: 'timer', u: ' ms' }), tl('Cache hit rate', 0, 'bad', { ic: 'zap', u: '%' }), tl('Database load', 92, 'bad', { ic: 'db', u: '%' }), tl('Data shown', 'fresh', 'good', { ic: 'check' })],
  nodes: (() => { const n = LA(); delete n.cache; return n; })(), edges: [['user', 'server'], ['server', 'db']],
  svg: chip('cpu', 770, 252, 124, 'DB 92% busy', RED),
  rest: 2500,
  run: async c => {
    c.cls('n-db-b', 'pulse');
    const flow = async d => { await c.wait(d); await c.hop('user', 'server', 'req', 1700); await c.hop('server', 'db', 'req', 1700); await c.hop('db', 'server', 'res', 1700); await c.hop('server', 'user', 'res', 1700); };
    c.cap('A user opens a product page…');
    const f = [flow(0), flow(1800), flow(3600)];
    await c.wait(2400); c.cap('…the app asks the database.');
    await c.wait(2400); c.cap('Then the next user asks for the same thing. And the next. And the next.');
    await c.wait(3600); c.cap('The database is busy, so everybody waits.');
    await Promise.all(f);
  } },

/* 2 ------------------------------------------------------------------ */
{ topic: 0, name: 'Hit, miss & cache-aside', short: 'Hit / Miss', lb: 'Hit/Miss', tag: ['how', 'How it works'],
  title: 'Cache hit, cache miss, and cache-aside',
  p: ['A <span class="hl">cache</span> is a small, very fast storage. We keep copies of popular answers there, so most requests never reach the database.', 'Found in the cache? That is a <b>hit</b>: fast. Not found? That is a <b>miss</b>: we must ask the database. With <b>cache-aside</b> (also called lazy loading), your app is in charge and follows 4 steps:'],
  list: ['Look in the cache first.', 'Miss? Read the database.', 'Save the answer in the cache.', 'Send the answer to the user.'],
  after: ['Next time, steps 1 and 4 are enough and the database is left alone.'],
  pc: { pros: ['Faster responses (5 ms instead of 450 ms).', 'Less load on the database.', 'Fewer repeated, expensive queries.', 'Handles more users with the same database.'] },
  metrics: [tl('Requests', 0, 'info', { ic: 'users' }), tl('Cache hits', 0, 'info', { ic: 'zap' }), tl('Database reads', 0, 'info', { ic: 'db' }), tl('Hit rate', 0, 'bad', { ic: 'act', u: '%' })],
  nodes: LA(), edges: LA_EDGES,
  svg: chip('ct', 580, 170, 170, 'Cache: empty', PAPER, { dash: 1 }) +
    chip('badge', 250, 128, 190, 'MISS: not in cache', AMBER, { hidden: 1 }) + chip('tm', 125, 250, 150, '450 ms · slow', RED, { hidden: 1 }) +
    chip('s1', 590, 255, 150, '1 Check cache', PAPER) + chip('s2', 640, 300, 150, '2 Read database', PAPER) + chip('s3', 250, 190, 150, '3 Save a copy', PAPER) + chip('s4', 250, 226, 150, '4 Answer user', PAPER),
  run: async c => {
    let req = 0, hits = 0, reads = 0;
    const light = (ids, on) => ids.forEach(i => { c.fill('s' + i + '-r', on ? '#b2d491' : PAPER); });
    const stat = () => { c.m(0, { v: req, t: 'info' }); c.m(1, { v: hits, t: 'info' }); c.m(2, { v: reads, t: 'info' }); const r = hits / req * 100; c.m(3, { v: r, u: '%', t: r >= 70 ? 'good' : r >= 40 ? 'warn' : 'bad' }); };
    for (let k = 0; k < 4; k++) {
      light([1, 2, 3, 4], false); c.hide('badge'); c.hide('tm'); req++;
      c.cap(k === 0 ? 'Request 1: a user wants product 7. The cache is empty.' : 'Request ' + (k + 1) + ': the same product again.');
      await c.hop('user', 'server', 'req', k ? 1000 : 1500);
      light([1], true);
      await c.hop('server', 'cache', 'req', k ? 1000 : 1500);
      if (k === 0) {
        await c.hop('cache', 'server', 'miss', 1500);
        c.text('badge-t', 'MISS: not in cache'); c.fill('badge-r', '#fbe5bd'); c.pop('badge');
        c.cap('MISS. Step 2: read the database.'); light([2], true);
        await c.hop('server', 'db', 'req', 1500); await c.hop('db', 'server', 'res', 1500); reads++;
        c.cap('Step 3: save a copy in the cache for next time.'); light([3], true);
        await c.hop('server', 'cache', 'fill', 1400); c.chip('ct', 'Cache: product 7', GREEN); c.pop('ct');
      } else {
        await c.hop('cache', 'server', 'res', 1000); hits++;
        c.text('badge-t', 'HIT: found in cache'); c.fill('badge-r', '#b2d491'); c.pop('badge');
        if (k === 1) c.cap('HIT! The answer was already there. No database needed.');
      }
      light([4], true);
      await c.hop('server', 'user', 'res', k ? 1000 : 1500);
      c.text('tm-t', k ? '5 ms · fast' : '450 ms · slow'); c.fill('tm-r', k ? '#b2d491' : '#f6cfc7'); c.pop('tm');
      stat();
      await c.wait(k ? 1200 : 2000);
    }
    c.cap('4 requests · 1 database read · 3 hits. The more people ask, the better it gets.');
    await c.wait(3500);
  } },

/* 4 ------------------------------------------------------------------ */
{ topic: 1, name: 'When to use a cache', short: 'Cache it', tag: ['idea', 'Good fit'],
  title: 'Cache this: read a lot, change a little',
  p: ['A cache works best for data that <b>many people read</b> and that <b>rarely changes</b>.', 'It also helps when building the answer is slow, like a heavy database query, and when a slightly old answer is fine.'],
  callout: { t: 'good', ic: 'check', k: 'Quick test', x: 'Ask: “If this is 5 minutes old, does anyone get hurt?” If no, it is a good candidate.' },
  metrics: [tl('Read how often?', '—', 'info', { ic: 'eye' }), tl('Changes how often?', '—', 'info', { ic: 'edit' }), tl('A bit old is OK?', '—', 'info', { ic: 'clock' }), tl('Verdict', '—', 'info', { ic: 'check' })],
  noLegend: true,
  nodes: { cache: { k: 'cube', x: 730, y: 270, w: 66, color: 'green', icon: 'zap', label: 'Cache', r: 70 } },
  edges: [],
  svg: itemRows([['Product categories', 'read all day · changes monthly', 0, 'read all day, changes once a month.'], ['Country list', 'read all day · almost never changes', 0, 'it almost never changes.'], ['Heavy report query', 'takes 3 s to build · same for everyone', 0, 'slow to build, so save the result.'], ['Popular product page', '100,000 views an hour · changes daily', 0, 'huge traffic, small changes.']]) + chip('cnt', 730, 150, 190, 'stored in cache: 0', GREEN),
  run: listScene([['Product categories', '', ['very often', 'rarely', 'yes'], 'read all day, changes once a month.'], ['Country list', '', ['very often', 'almost never', 'yes'], 'it almost never changes.'], ['Heavy report query', '', ['often', 'rarely', 'yes'], 'slow to build, so save the result.'], ['Popular product page', '', ['very often', 'sometimes', 'yes'], 'huge traffic, small changes.']], true) },

/* 5 ------------------------------------------------------------------ */
{ topic: 1, name: 'When NOT to use a cache', short: 'Skip it', tag: ['problem', 'Careful'],
  title: 'Skip the cache when old data hurts',
  p: ['A cache holds a <b>copy</b>, and copies get old. Do not cache data that:', ''],
  list: ['changes all the time (live prices)', 'must always be exact (money)', 'is almost never read', 'is huge and rarely reused', 'is private, unless users are kept apart'],
  callout: { t: 'warn', ic: 'alert', k: 'Why?', x: 'If a wrong or old answer can cost money or leak secrets, the speed is not worth the risk.' },
  metrics: [tl('Read how often?', '—', 'info', { ic: 'eye' }), tl('Changes how often?', '—', 'info', { ic: 'edit' }), tl('A bit old is OK?', '—', 'info', { ic: 'clock' }), tl('Verdict', '—', 'info', { ic: 'check' })],
  noLegend: true,
  nodes: { cache: { k: 'cube', x: 730, y: 270, w: 66, color: 'green', icon: 'zap', label: 'Cache', r: 70 } },
  edges: [],
  svg: itemRows([['Live stock price', 'changes every second', 0], ['Bank account balance', 'must always be exact', 0], ['A page nobody opens', 'read once a month', 0], ['4 GB video file', 'huge and hardly reused', 0], ['Private user data', 'could leak to other users', 0]]) + chip('cnt', 730, 150, 220, 'kept out of cache: 0', RED),
  run: listScene([['Live stock price', '', ['very often', 'constantly', 'no'], 'the value changes every second.'], ['Bank account balance', '', ['often', 'often', 'no'], 'a wrong number is real money.'], ['A page nobody opens', '', ['almost never', 'rarely', 'yes'], 'never reused, so no gain.'], ['4 GB video file', '', ['rarely', 'never', 'yes'], 'too big for little reuse.'], ['Private user data', '', ['often', 'often', 'no'], 'one user could see another’s data.']], false) },

/* 6 ------------------------------------------------------------------ */
{ topic: 1, name: 'Real-world examples', short: 'Examples', tag: ['recap', 'Cheat sheet'],
  title: 'Quick check: would you cache it?',
  p: ['Use this table as a cheat sheet.', '<b>“Carefully”</b> means: only with a very short timer and extra rules — or skip it.'],
  callout: { t: 'idea', ic: 'bulb', k: 'Rule of thumb', x: 'Same for everyone + changes rarely = cache it. Personal or exact = think twice.' },
  metrics: [tl('Yes', 0, 'good', { ic: 'check' }), tl('Usually', 0, 'warn', { ic: 'check' }), tl('Carefully', 0, 'bad', { ic: 'alert' }), tl('Golden question', 'is old data OK?', 'info', { ic: 'bulb' })],
  noLegend: true, nodes: {}, edges: [],
  overlay: `<div class="ov-table"><div class="tr head" style="grid-template-columns:1.25fr .8fr 2fr"><div>Scenario</div><div>Use cache?</div><div>Why</div></div>` + rowsHtml('1.25fr .8fr 2fr', [
    ['Product categories', '<span class="verdict yes">Yes</span>', '<span class="why">Same for everyone. Changes rarely.</span>'],
    ['Country list', '<span class="verdict yes">Yes</span>', '<span class="why">Almost never changes.</span>'],
    ['User profile', '<span class="verdict usually">Usually</span>', '<span class="why">Fine, but clear it when the user edits it.</span>'],
    ['Bank account balance', '<span class="verdict careful">Carefully</span>', '<span class="why">A wrong number is a real money problem. Tiny timer, or skip.</span>']]) + `</div>`,
  rest: 3000,
  run: async c => {
    const t = [[0, 'good'], [0, 'warn'], [0, 'bad']]; const cnt = [0, 0, 0];
    const kinds = [0, 0, 1, 2];
    const say = ['Product categories: yes!', 'Country list: yes!', 'User profile: usually yes.', 'Bank balance: be careful.'];
    for (let i = 0; i < 4; i++) {
      c.cap(say[i]); c.cls('tr' + i, 'show hl'); cnt[kinds[i]]++;
      c.m(kinds[i], { v: cnt[kinds[i]], t: t[kinds[i]][1] });
      await c.wait(2800); c.cls('tr' + i, '', 'hl');
    }
    c.cap('Not sure? Ask: can this data be a little old?');
    await c.wait(3500);
  } },

/* 7 ------------------------------------------------------------------ */
{ topic: 2, name: 'In-memory cache', short: 'In-memory', lb: 'Memory', tag: ['type', 'Type 1'],
  title: 'In-memory cache: lives inside the app',
  p: ['The cache is stored <b>inside the application process</b> (example: C# <b>MemoryCache</b>).'],
  pc: { pros: ['Very fast.', 'No network overhead.'], cons: ['Not shared between instances.', 'Lost when the application restarts.'] },
  metrics: [tl('Speed', 'very fast', 'good', { ic: 'zap' }), tl('Network trip', 'none', 'good', { ic: 'share' }), tl('Survives restart?', 'no', 'bad', { ic: 'clock' }), tl('Database reads', 0, 'info', { ic: 'db' })],
  nodes: {
    user: { k: 'users', sm: 1, x: 120, y: 285, r: 62, label: 'Users' },
    app: { k: 'cube', x: 430, y: 285, w: 58, color: 'blue', icon: 'server', label: 'App', sub: 'Server', r: 62 },
    db: { k: 'cyl', x: 740, y: 285, w: 50, label: 'database', r: 60, lx: 0, ly: 76 }
  },
  edges: [['user', 'app'], ['app', 'db']],
  svg: chip('ca', 430, 168, 230, 'Cache inside the app: empty', PAPER, { dash: 1 }),
  run: async c => {
    let reads = 0;
    c.cap('Request 1: the cache inside the app is empty.');
    await c.hop('user', 'app', 'req', 1500);
    c.cap('Miss → the app asks the database.');
    await c.hop('app', 'db', 'req', 1600); await c.hop('db', 'app', 'res', 1600); c.m(3, { v: ++reads, t: 'info' });
    c.cap('The app keeps a copy in its own memory.');
    c.chip('ca', 'Cache inside the app: product 7', GREEN); c.pop('ca');
    await c.hop('app', 'user', 'res', 1500);
    await c.wait(1200);
    c.cap('Request 2: found in memory. Very fast, no network trip.');
    await c.hop('user', 'app', 'req', 1100); await c.hop('app', 'user', 'res', 1100);
    await c.wait(2000);
    c.cap('The app restarts… and its cache is gone.');
    c.cls('n-app-b', 'shake'); await c.wait(1600); c.cls('n-app-b', '', 'shake');
    c.chip('ca', 'Cache inside the app: empty', PAPER); c.pop('ca');
    await c.wait(1800);
    c.cap('Request 3: miss again. The database is asked once more.');
    await c.hop('user', 'app', 'req', 1300); await c.hop('app', 'db', 'req', 1500); await c.hop('db', 'app', 'res', 1500); c.m(3, { v: ++reads, t: 'warn' });
    await c.hop('app', 'user', 'res', 1300);
    await c.wait(3000);
  } },

/* 8 ------------------------------------------------------------------ */
{ topic: 2, name: 'Distributed cache', short: 'Shared', tag: ['type', 'Type 2'],
  title: 'Distributed cache: one cache for everyone',
  p: ['The cache runs as an <b>external service</b> (examples: <b>Redis</b>, <b>Memcached</b>). Every app instance talks to it over the network.'],
  pc: { pros: ['Shared between instances.', 'Supports horizontal scaling.'], cons: ['Network overhead.', 'Requires infrastructure management.'] },
  metrics: [tl('Speed', 'fast', 'good', { ic: 'zap' }), tl('Shared by servers?', 'yes', 'good', { ic: 'share' }), tl('Survives app restart?', 'yes', 'good', { ic: 'clock' }), tl('Database reads', 0, 'info', { ic: 'db' })],
  nodes: {
    user: { k: 'users', sm: 1, x: 100, y: 270, r: 62, label: 'Users' },
    A: { k: 'cube', x: 320, y: 150, w: 50, color: 'blue', icon: 'server', label: 'App A', r: 54 },
    B: { k: 'cube', x: 320, y: 370, w: 50, color: 'blue', icon: 'server', label: 'App B', r: 54 },
    cache: { k: 'cube', x: 610, y: 150, w: 56, color: 'green', icon: 'zap', label: 'Redis', sub: 'shared', r: 62 },
    db: { k: 'cyl', x: 650, y: 370, w: 48, label: 'database', r: 58, lx: 110, ly: 8 }
  },
  edges: [['user', 'A'], ['user', 'B'], ['A', 'cache'], ['B', 'cache'], ['A', 'db'], ['B', 'db']],
  svg: chip('rk', 780, 150, 180, 'Shared: empty', PAPER, { dash: 1 }),
  run: async c => {
    c.cap('Request 1 goes to App A. It asks the shared cache.');
    await c.hop('user', 'A', 'req', 1500); await c.hop('A', 'cache', 'req', 1500); await c.hop('cache', 'A', 'miss', 1500);
    c.cap('Miss → read the database, then save in the shared cache.');
    await c.hop('A', 'db', 'req', 1800); await c.hop('db', 'A', 'res', 1800); c.m(3, { v: 1, t: 'good' });
    await c.hop('A', 'cache', 'fill', 1500); c.chip('rk', 'Shared: product 7', GREEN); c.pop('rk');
    await c.hop('A', 'user', 'res', 1500);
    await c.wait(1400);
    c.cap('Request 2 goes to App B. It asks the same shared cache.');
    await c.hop('user', 'B', 'req', 1500); await c.hop('B', 'cache', 'req', 1500); await c.hop('cache', 'B', 'res', 1500);
    c.cap('HIT! B used what A saved. Only one database read in total.');
    await c.hop('B', 'user', 'res', 1500);
    await c.wait(2400);
    c.cap('Even if App A restarts, the data is safe in the shared cache.');
    c.cls('n-A-b', 'shake'); await c.wait(1800); c.cls('n-A-b', '', 'shake');
    await c.wait(3000);
  } },

/* 9 ------------------------------------------------------------------ */
{ topic: 2, name: 'In-memory vs distributed', short: 'Compare', tag: ['recap', 'Compare'],
  title: 'Side by side',
  p: ['Neither is “better”. Pick the one that matches your app.', '<b>One server?</b> In-memory is simple and fast. <b>Many servers?</b> Use a distributed cache.'],
  callout: { t: 'idea', ic: 'bulb', k: 'Remember', x: 'In-memory = fast and private. Distributed = shared and scalable.' },
  metrics: [tl('In-memory wins', 0, 'info', { ic: 'zap' }), tl('Distributed wins', 0, 'info', { ic: 'share' }), tl('One server?', 'in-memory', 'good', { ic: 'server' }), tl('Many servers?', 'distributed', 'good', { ic: 'layers' })],
  noLegend: true, nodes: {}, edges: [],
  overlay: `<div class="ov-table"><div class="tr head" style="grid-template-columns:1.3fr 1fr 1fr"><div>Feature</div><div>In-memory</div><div>Distributed</div></div>` + rowsHtml('1.3fr 1fr 1fr', [
    ['Speed', '<span class="verdict yes">Fastest</span>', 'Fast (one network trip)'],
    ['Shared between servers', 'No', '<span class="verdict yes">Yes</span>'],
    ['Grows with your app', 'Limited', '<span class="verdict yes">Better</span>'],
    ['Survives a restart', 'Usually no', 'Depends on setup'],
    ['Effort to run', '<span class="verdict yes">Low</span>', 'Higher'],
    ['Examples', 'C# MemoryCache', 'Redis, Memcached']]) + `</div>`,
  rest: 3000,
  run: async c => {
    const win = [0, 1, 1, null, 0, null]; const sc = [0, 0];
    const say = ['Speed: in-memory wins. No network trip.', 'Sharing: only distributed can share.', 'Growth: distributed scales better.', 'Restart: it depends on how you set it up.', 'Effort: in-memory is much simpler.', 'Examples you will meet in real projects.'];
    for (let i = 0; i < 6; i++) {
      c.cap(say[i]); c.cls('tr' + i, 'show hl');
      if (win[i] !== null) { sc[win[i]]++; c.m(win[i], { v: sc[win[i]], t: 'good' }); }
      await c.wait(2700); c.cls('tr' + i, '', 'hl');
    }
    await c.wait(2500);
  } },

/* 13 ----------------------------------------------------------------- */
{ topic: 3, name: 'Stale data', short: 'Stale', tag: ['problem', 'Problem'],
  title: 'The problem: cached data gets old',
  p: ['A cache is only a <b>copy</b>. When the original changes, the copy does not know.', 'The price becomes $20 in the database, but the cache still says $10. Users see the <b>wrong price</b>. This is called <span class="hl">stale</span> data.'],
  callout: { t: 'idea', ic: 'spark', k: 'A famous joke', x: '“There are only two hard things in computer science: cache invalidation and naming things.”' },
  metrics: [tl('Database price', '$10', 'info', { ic: 'db' }), tl('Cache price', '$10', 'info', { ic: 'zap' }), tl('User sees', '—', 'info', { ic: 'eye' }), tl('Data shown', 'fresh', 'good', { ic: 'check' })],
  nodes: LA({ db: { k: 'cyl', x: 770, y: 345, w: 52, r: 62 }, admin: { k: 'pill', x: 770, y: 140, text: 'Admin', r: 26 } }),
  edges: [['user', 'server'], ['server', 'cache'], ['server', 'db'], ['admin', 'db', { one: 1 }]],
  svg: chip('kc', 590, 170, 190, 'Cache: price = $10', GREEN) + chip('kd', 770, 432, 210, 'Database: price = $10', GREEN) + chip('ub', 125, 250, 170, 'User sees $10', RED, { hidden: 1 }),
  run: async c => {
    c.cap('The price is $10 in the database and in the cache. All good.');
    await c.wait(2800);
    c.cap('The admin changes the price to $20 in the database.');
    await c.hop('admin', 'db', 'fill', 1800);
    c.chip('kd', 'Database: price = $20', AMBER); c.pop('kd'); c.m(0, { v: '$20', t: 'info' });
    await c.wait(1200);
    c.cap('The cache does not know. It still says $10.');
    c.fill('kc-r', '#f6cfc7'); c.m(3, { v: 'stale', t: 'bad' });
    await c.wait(2800);
    c.cap('A user asks for the price…');
    await c.hop('user', 'server', 'req', 1500); await c.hop('server', 'cache', 'req', 1500); await c.hop('cache', 'server', 'res', 1500); await c.hop('server', 'user', 'res', 1500);
    c.pop('ub'); c.m(2, { v: '$10', t: 'bad' });
    c.cap('The user sees the OLD price. That is stale data.');
    await c.wait(4000);
  } },

/* 14 ----------------------------------------------------------------- */
{ topic: 3, name: 'TTL (time to live)', short: 'TTL', tag: ['fix', 'Fix #1'],
  title: 'Fix #1: give every item a timer (TTL)',
  p: ['<span class="hl">TTL</span> means <b>time to live</b>. Each cached item gets a countdown. When it reaches zero, the item is deleted.', 'The next request misses, reads the fresh value from the database, and saves it again. Simple, and very little code.'],
  callout: { t: 'idea', ic: 'timer', k: 'Choosing the time', x: 'Short TTL = fresher data but more database work. Long TTL = fewer reads but older data.' },
  metrics: [tl('Time left', 60, 'warn', { ic: 'timer', u: ' s' }), tl('Cache price', '$10', 'warn', { ic: 'zap' }), tl('Database price', '$20', 'info', { ic: 'db' }), tl('Data shown', 'stale', 'bad', { ic: 'alert' })],
  nodes: LA({ db: { k: 'cyl', x: 770, y: 345, w: 52, r: 62 } }), edges: LA_EDGES,
  svg: chip('kc', 590, 160, 190, 'Cache: price = $10', RED) + chip('kd', 770, 432, 210, 'Database: price = $20', GREEN) + chip('ub', 125, 250, 170, 'User sees $20', GREEN, { hidden: 1 }) +
    `<g id="ttl" transform="translate(510 196)"><text y="-4" font-size="11" fill="#5f584f" font-weight="700">TTL TIMER</text><rect x="0" y="4" width="160" height="12" rx="6" fill="${PAPER}" style="stroke:var(--ink)" stroke-width="2"/><rect id="ttl-b" x="2" y="6" width="156" height="8" rx="4" fill="#e3ae3c"/><text id="ttl-t" x="170" y="14" font-size="12" font-weight="700" fill="#1d1b18" style="fill:var(--ink)">60 s</text></g>`,
  run: async c => {
    c.cap('The database says $20, but the cached $10 has a TTL timer: 60 seconds.');
    await c.wait(2600);
    c.cap('Time passes (shown here as a time-lapse)…');
    await c.tween(60, 0, 7000, v => { c.$('ttl-b').setAttribute('width', 156 * v / 60); c.text('ttl-t', Math.round(v) + ' s'); c.mset(0, { v: Math.round(v), u: ' s', t: 'warn' }); });
    c.cap('Timer ends → the cache deletes the old entry.');
    c.chip('kc', 'Cache: empty', PAPER); c.pop('kc'); c.m(1, { v: '—', t: 'info' });
    await c.wait(2200);
    c.cap('The next user asks. Miss → read the database.');
    await c.hop('user', 'server', 'req', 1400); await c.hop('server', 'cache', 'req', 1400); await c.hop('cache', 'server', 'miss', 1400);
    await c.hop('server', 'db', 'req', 1500); await c.hop('db', 'server', 'res', 1500);
    c.cap('Save the fresh $20 with a new timer.');
    await c.hop('server', 'cache', 'fill', 1400);
    c.chip('kc', 'Cache: price = $20', GREEN); c.pop('kc'); c.m(1, { v: '$20', t: 'good' }); c.m(3, { v: 'fresh', t: 'good' });
    c.$('ttl-b').setAttribute('width', 156); c.text('ttl-t', '60 s'); c.m(0, { v: 60, u: ' s', t: 'good' });
    await c.hop('server', 'user', 'res', 1400);
    c.pop('ub');
    c.cap('The user sees the new price. The timer keeps data from staying old forever.');
    await c.wait(3800);
  } },

/* 15 ----------------------------------------------------------------- */
{ topic: 3, name: 'Manual invalidation', short: 'Delete', tag: ['fix', 'Fix #2'],
  title: 'Fix #2: delete the cache when data changes',
  p: ['Do not wait for a timer. When you change the data, <b>delete the cached copy</b> right away:'],
  list: ['Update the database.', 'Delete the cache entry.', 'The next request is a miss.', 'It reads the new value and saves it.'],
  callout: { t: 'good', ic: 'bulb', k: 'Order matters', x: 'Update the database first, then delete the cache. Keep a TTL too, as a safety net.' },
  metrics: [tl('Database price', '$10', 'info', { ic: 'db' }), tl('Cache price', '$10', 'info', { ic: 'zap' }), tl('User sees', '—', 'info', { ic: 'eye' }), tl('Data shown', 'fresh', 'good', { ic: 'check' })],
  nodes: LA({ db: { k: 'cyl', x: 770, y: 345, w: 52, r: 62 }, admin: { k: 'pill', x: 125, y: 150, text: 'Admin', r: 26 } }),
  edges: [['user', 'server'], ['server', 'cache'], ['server', 'db'], ['admin', 'server', { one: 1 }]],
  svg: chip('kc', 590, 170, 190, 'Cache: price = $10', GREEN) + chip('kd', 770, 432, 210, 'Database: price = $10', GREEN) + chip('ub', 125, 250, 170, 'User sees $20', GREEN, { hidden: 1 }) +
    chip('s1', 812, 78, 170, '1 Update database', PAPER) + chip('s2', 812, 114, 170, '2 Delete cache', PAPER) + chip('s3', 812, 150, 170, '3 Next: cache miss', PAPER) + chip('s4', 812, 186, 170, '4 Save fresh value', PAPER),
  run: async c => {
    const on = i => c.fill('s' + i + '-r', '#b2d491');
    c.cap('The admin changes the price to $20.');
    await c.hop('admin', 'server', 'req', 1500);
    c.cap('Step 1: update the database.');
    await c.hop('server', 'db', 'fill', 1500); c.chip('kd', 'Database: price = $20', GREEN); c.pop('kd'); c.m(0, { v: '$20', t: 'info' }); on(1);
    await c.wait(900);
    c.cap('Step 2: delete the old copy from the cache.');
    await c.hop('server', 'cache', 'inval', 1600);
    c.chip('kc', 'Cache: empty', PAPER); c.pop('kc'); c.m(1, { v: '—', t: 'info' }); on(2);
    await c.wait(1800);
    c.cap('Step 3: the next user asks. Miss → read the database.');
    await c.hop('user', 'server', 'req', 1400); await c.hop('server', 'cache', 'req', 1400); await c.hop('cache', 'server', 'miss', 1400); on(3);
    await c.hop('server', 'db', 'req', 1500); await c.hop('db', 'server', 'res', 1500);
    c.cap('Step 4: save the fresh value in the cache.');
    await c.hop('server', 'cache', 'fill', 1400); c.chip('kc', 'Cache: price = $20', GREEN); c.pop('kc'); c.m(1, { v: '$20', t: 'good' }); on(4);
    await c.hop('server', 'user', 'res', 1400); c.pop('ub'); c.m(2, { v: '$20', t: 'good' });
    c.cap('The user sees the new price straight away.');
    await c.wait(3800);
  } },

/* 16 ----------------------------------------------------------------- */
{ topic: 4, name: 'Cache stampede', short: 'Stampede', tag: ['problem', 'Problem'],
  title: 'Cache stampede: everyone asks at once',
  p: ['A very popular item <b>expires</b>. In the same second, <b>1,000 users</b> ask for it. All of them get a miss, and all run to the database.', 'The database cannot answer 1,000 identical questions together. It slows down or even falls over.'],
  callout: { t: 'warn', ic: 'alert', k: 'Why it is scary', x: 'The cache was protecting the database. When the key expires, the protection disappears for a moment.' },
  metrics: [tl('Requests at once', 1, 'info', { ic: 'users' }), tl('Cache hit rate', 99, 'good', { ic: 'zap', u: '%' }), tl('Database load', 20, 'good', { ic: 'db', u: '%' }), tl('Response time', 5, 'good', { ic: 'timer', u: ' ms' })],
  nodes: LA(), edges: LA_EDGES,
  svg: chip('kc', 590, 170, 220, 'Cache: hot product', GREEN),
  run: async c => {
    c.cap('A hot product is cached. Everyone is happy.');
    await c.wait(2600);
    c.cap('Its timer ends. The cache entry disappears.');
    c.chip('kc', 'Cache: empty (expired)', RED); c.pop('kc'); c.m(1, { v: 0, u: '%', t: 'bad', dur: 1800 });
    await c.wait(2400);
    c.cap('1,000 users ask for it in the same second…');
    c.m(0, { v: 1000, t: 'bad', dur: 5200 });
    const flow = async d => { await c.wait(d); await c.hop('user', 'server', 'req', 1500); await c.hop('server', 'cache', 'req', 1400); await c.hop('cache', 'server', 'miss', 1400); await c.hop('server', 'db', 'req', 1700); await c.hop('db', 'server', 'res', 1700); await c.hop('server', 'user', 'res', 1500); };
    const fl = []; for (let i = 0; i < 8; i++) fl.push(flow(i * 420));
    await c.wait(5400);
    c.cap('Every one of them goes to the database at the same time!');
    c.m(2, { v: 100, u: '%', t: 'bad', dur: 2400 }); c.m(3, { v: 4000, u: ' ms', t: 'bad', dur: 2400 });
    c.cls('n-db-b', 'shake'); c.fill('n-db-body', '#ef8f85');
    await Promise.all(fl);
    c.cap('The database is overloaded. Everyone waits — or gets an error.');
    await c.wait(2600);
  } },

/* 17 ----------------------------------------------------------------- */
{ topic: 4, name: 'Distributed lock', short: 'Lock', tag: ['fix', 'The fix'],
  title: 'The fix: only one request rebuilds the cache',
  p: ['When the key is missing, the <b>first request takes a lock</b> and goes to the database. The others <b>wait</b>.', 'When the first one saves the answer in the cache, the waiting requests read it from there. The database gets <span class="hl">one</span> query, not 1,000.'],
  callout: { t: 'idea', ic: 'lock', k: 'Why “distributed”?', x: 'The lock is kept in the shared cache (like Redis), so every app server can see it.' },
  metrics: [tl('Requests', 3, 'info', { ic: 'users' }), tl('Database queries', 0, 'good', { ic: 'db' }), tl('Lock', 'free', 'info', { ic: 'lock' }), tl('Cache', 'empty', 'warn', { ic: 'zap' })],
  nodes: LA(), edges: LA_EDGES,
  svg: chip('kc', 590, 170, 200, 'Cache: empty', PAPER, { dash: 1 }) + chip('lk', 590, 218, 200, 'Lock: free', GREEN) + chip('w2', 250, 255, 190, 'Request 2: waiting', AMBER, { hidden: 1 }) + chip('w3', 250, 218, 190, 'Request 3: waiting', AMBER, { hidden: 1 }),
  run: async c => {
    c.cap('3 requests ask for the same missing key.');
    const toCache = async (n, d) => { await c.wait(d); await c.hop('user', 'server', 'req', 1400, { label: n }); await c.hop('server', 'cache', 'req', 1300, { label: n }); await c.hop('cache', 'server', 'miss', 1300, { label: n }); };
    await Promise.all([toCache(1, 0), toCache(2, 700), toCache(3, 1400)]);
    c.cap('All 3 missed. Request 1 grabs the lock. The others must wait.');
    c.chip('lk', 'Lock: held by #1', AMBER); c.pop('lk'); c.m(2, { v: 'held by #1', t: 'warn' });
    c.pop('w2'); c.pop('w3'); c.cls('w2', 'pulse'); c.cls('w3', 'pulse');
    await c.wait(2600);
    c.cap('Only request 1 asks the database.');
    await c.hop('server', 'db', 'req', 1800, { label: 1 }); await c.hop('db', 'server', 'res', 1800, { label: 1 }); c.m(1, { v: 1, t: 'good' });
    c.cap('It saves the answer in the cache and releases the lock.');
    await c.hop('server', 'cache', 'fill', 1400);
    c.chip('kc', 'Cache: product 7', GREEN); c.pop('kc'); c.chip('lk', 'Lock: free', GREEN); c.m(2, { v: 'free', t: 'good' }); c.m(3, { v: 'filled', t: 'good' });
    c.hide('w2'); c.hide('w3');
    await c.wait(900);
    c.cap('Requests 2 and 3 now simply read from the cache.');
    const reader = async (n, d) => { await c.wait(d); await c.hop('server', 'cache', 'req', 1200, { label: n }); await c.hop('cache', 'server', 'res', 1200, { label: n }); await c.hop('server', 'user', 'res', 1300, { label: n }); };
    await Promise.all([c.hop('server', 'user', 'res', 1300, { label: 1 }), reader(2, 500), reader(3, 1100)]);
    c.cap('3 requests · only 1 database query. The database stays calm.');
    await c.wait(3800);
  } }
];

window.DECK = { topics, steps };
})();
