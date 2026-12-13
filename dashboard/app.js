// Token Radar v5, model radar-3 dashboard. Reads window.RADAR (written beside dashboard/ by
// main.ts) and renders three views from the one dataset. The board's first screen needs no
// click: a verification strip recomputes the model's integrity in the page (watchlist coverage,
// ranks, ordering, every row's decomposition), a hero panel decomposes the top protocol's value
// factor by factor with its peer evidence and sensitivity pair, and its farm plan is priced at
// three budgets with total cash and duration; a how-to-read strip under the hero states what a
// rank claims (#1 / #2 / #10 / median implied values) and the evidence-grade scale with row
// counts per grade. Below, the ranked board carries peer evidence and
// a farm summary on every row and is sortable and filterable; each protocol has a detail view
// with the full arithmetic, its traded peers and all farm steps; the Live tokens view holds the
// traded protocols the multiples are read from, kept apart from the ranking. No network.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) return;
  var app = document.getElementById('app');
  var bySlug = {};
  D.rows.forEach(function (r) { bySlug[r.slug] = r; });

  var nf = new Intl.NumberFormat('en-US');
  function usd(n) {
    if (n === null || n === undefined) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + nf.format(Math.round(n));
  }
  function pct(n) { return n === null || n === undefined ? 'n/a' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function mult(n) { return n === null || n === undefined ? 'n/a' : n.toFixed(3) + 'x'; }
  function ageText(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return days + 'd';
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) node.appendChild(x); });
      else node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  // ---- routing: #board?lane=early&cat=Dexs&q=..., #p/<slug>, #live ----
  function route() {
    var h = location.hash.replace(/^#/, '');
    var q = {};
    var qi = h.indexOf('?');
    if (qi >= 0) { new URLSearchParams(h.slice(qi + 1)).forEach(function (v, k) { q[k] = v; }); h = h.slice(0, qi); }
    if (h.indexOf('p/') === 0) return { view: 'detail', slug: decodeURIComponent(h.slice(2)) };
    if (h === 'live') return { view: 'live' };
    return { view: 'board', lane: q.lane || 'all', cat: q.cat || 'all', chain: q.chain || 'all', q: q.q || '', sort: q.sort || 'rank', dir: q.dir === 'asc' ? 1 : -1 };
  }
  function boardHash(s) {
    var p = new URLSearchParams();
    if (s.lane !== 'all') p.set('lane', s.lane);
    if (s.cat !== 'all') p.set('cat', s.cat);
    if (s.chain !== 'all') p.set('chain', s.chain);
    if (s.q) p.set('q', s.q);
    if (s.sort !== 'rank') { p.set('sort', s.sort); p.set('dir', s.dir === 1 ? 'asc' : 'desc'); }
    var str = p.toString();
    return '#board' + (str ? '?' + str : '');
  }

  // ---- verification strip: the page re-checks the model on its own data, live ----
  function verify() {
    var rows = D.rows.slice().sort(function (a, b) { return a.rank - b.rank; });
    var ranksOk = rows.every(function (r, i) { return r.rank === i + 1; });
    var orderOk = rows.every(function (r, i) { return i === 0 || r.implied_value_usd <= rows[i - 1].implied_value_usd; });
    var recomputed = 0;
    rows.forEach(function (r) {
      var m = r.model;
      var v = r.tvl_usd * m.peer_multiple * m.growth_factor * m.maturity_factor;
      if (Math.abs(v - r.implied_value_usd) <= Math.max(2, r.implied_value_usd * 0.002)) recomputed++;
    });
    var liveSlugs = {};
    D.live.forEach(function (p) { liveSlugs[p.slug] = 1; });
    var disjoint = rows.every(function (r) { return !liveSlugs[r.slug]; });
    return { ranksOk: ranksOk, orderOk: orderOk, recomputed: recomputed, disjoint: disjoint };
  }
  function check(ok, label) {
    return el('span', { class: 'check' + (ok ? '' : ' bad') },
      el('b', { text: ok ? '\u2713' : '\u2717' }), ' ' + label);
  }
  function verifyStrip() {
    var c = D.counts, v = verify();
    return el('section', { class: 'verify' },
      el('span', { class: 'verify-label', text: 'VERIFIED IN THIS PAGE' }),
      check(c.watchlist_covered === c.watchlist_total,
        'watchlist coverage ' + c.watchlist_covered + '/' + c.watchlist_total),
      check(v.ranksOk && v.orderOk, 'ranks 1\u2013' + c.ranked + ', values non-rising'),
      check(v.recomputed === c.ranked,
        'model recomputes ' + v.recomputed + '/' + c.ranked + ' rows'),
      check(v.disjoint, c.live + ' traded kept out of ranking'),
      el('span', { class: 'check plain', text: c.products + ' products set aside \u00b7 snapshot ' + D.as_of }));
  }

  // ---- hero: the top protocol decomposed, and its farm plan priced, without a click ----
  function factor(label, value, sub) {
    return el('div', { class: 'factor' },
      el('span', { class: 'factor-label', text: label }),
      el('b', { text: value }),
      el('span', { class: 'factor-sub', text: sub }));
  }
  function op(sym) { return el('span', { class: 'op', text: sym }); }
  function hero() {
    var r = D.rows[0], m = r.model;
    var weightPct = Math.round(m.shrink_weight_category * 100);
    var decomp = el('section', { class: 'hero-card decomp' },
      el('h2', null, 'Why #1 is #1: ', el('button', { class: 'hero-name', onclick: function () { location.hash = '#p/' + encodeURIComponent(r.slug); } }, r.name),
        el('span', { class: 'lane ' + r.lane, text: r.lane === 'watchlist' ? 'WATCHLIST' : 'EARLY' })),
      el('div', { class: 'equation' },
        factor('TVL (snapshot)', usd(r.tvl_usd), (r.category || 'Uncategorised') + ' \u00b7 ' + r.chains.slice(0, 2).join(', ')),
        op('\u00d7'),
        factor('Peer multiple used', mult(m.peer_multiple),
          'category median ' + mult(m.category_median_multiple) + ' from ' + m.peer_count + ' traded peer' + (m.peer_count === 1 ? '' : 's') +
          ', shrunk ' + weightPct + '% category / ' + (100 - weightPct) + '% market (' + mult(m.global_median_multiple) + ')'),
        op('\u00d7'),
        factor('Growth factor', 'x ' + m.growth_factor.toFixed(4), '7d TVL ' + pct(m.growth_pct) + ', weight ' + D.constants.growth_weight),
        op('\u00d7'),
        factor('Maturity factor', 'x ' + m.maturity_factor.toFixed(4),
          (m.age_days === null ? 'age unrecorded, 365d default' : m.age_days + ' days (' + ageText(m.age_days) + ') with no token')),
        op('='),
        el('div', { class: 'factor total' },
          el('span', { class: 'factor-label', text: 'Implied value' }),
          el('b', { text: usd(r.implied_value_usd) }),
          el('span', { class: 'factor-sub', text: 'base ' + usd(m.base_value_usd) + ' before growth/maturity' }))),
      el('p', { class: 'sensitivity' },
        'Evidence grade ', el('b', { class: 'grade ' + m.evidence_grade, text: m.evidence_grade }),
        ' (' + m.peer_count + ' traded peer' + (m.peer_count === 1 ? '' : 's') + ' in category). Sensitivity: at the market median alone this row is ',
        el('b', { text: usd(m.value_at_market_median_usd) }),
        m.value_at_category_median_usd === null ? '' : '; at the raw category median, unshrunk, ',
        m.value_at_category_median_usd === null ? null : el('b', { text: usd(m.value_at_category_median_usd) }),
        '. The shrunk figure above is the claim; the pair shows what the evidence can and cannot carry.'));
    var farm = el('section', { class: 'hero-card farm' },
      el('h2', null, 'Farm #1 ', el('span', { text: r.name + ' \u00b7 three budgets, total cash and duration' })),
      el('div', { class: 'hero-tiers' }, r.tiers.map(function (t) {
        return el('div', { class: 'hero-tier' },
          el('h3', null, t.name, el('span', { text: '$' + nf.format(t.total_cash_usd) + ' cash' })),
          el('p', { class: 'tier-math', text: '$' + nf.format(t.capital_usd) + ' capital + ~$' + nf.format(t.gas_usd) + ' gas \u00b7 hold ' + t.hold_days + 'd \u00b7 ' + t.weekly_actions + ' weekly actions' }),
          el('p', { class: 'tier-action', text: t.steps[1].action }));
      })),
      el('p', { class: 'note', text: 'Five concrete steps per tier with cost and time each \u2014 open the row for the full plan. Every board row below carries the same three budgets.' }));
    return el('div', { class: 'hero' }, decomp, farm);
  }

  // ---- how-to-read strip: rank context and the evidence scale, before any click ----
  function howToRead() {
    var rows = D.rows;
    var tenth = rows[Math.min(9, rows.length - 1)];
    var median = rows[Math.floor((rows.length - 1) / 2)];
    var grades = { strong: 0, moderate: 0, thin: 0, 'market-only': 0 };
    rows.forEach(function (r) { if (grades[r.model.evidence_grade] !== undefined) grades[r.model.evidence_grade]++; });
    return el('section', { class: 'verify' },
      el('span', { class: 'verify-label', text: 'HOW TO READ THIS BOARD' }),
      el('span', { class: 'check plain' },
        'Rank is implied value, highest first \u2014 a model claim if a token were priced like its traded peers today, not a launch prediction: ',
        el('b', { text: '#1 ' + usd(rows[0].implied_value_usd) }),
        ' \u00b7 #2 ' + usd(rows[1].implied_value_usd) +
        ' \u00b7 #' + tenth.rank + ' ' + usd(tenth.implied_value_usd) +
        ' \u00b7 median #' + median.rank + ' ' + usd(median.implied_value_usd) + '. ' +
        'Implied = TVL \u00d7 peer multiple (category median shrunk toward the market median) \u00d7 growth \u00d7 maturity. ' +
        'Evidence grade counts traded peers in the category \u2014 strong \u22658 (' + grades.strong + ' rows), moderate \u22653 (' +
        grades.moderate + '), thin 1\u20132 (' + grades.thin + '), market-only 0 (' + grades['market-only'] +
        '): the thinner the grade, the more the row leans on the market median, so read its sensitivity pair in the detail view before trusting the rank.'));
  }

  // ---- board view ----
  var SORTS = {
    rank: function (r) { return r.rank; },
    tvl: function (r) { return r.tvl_usd; },
    growth: function (r) { return r.change_7d === null ? -1e9 : r.change_7d; },
    age: function (r) { return r.age_days === null ? -1 : r.age_days; },
    multiple: function (r) { return r.model.peer_multiple; },
    peers: function (r) { return r.model.peer_count; },
    farm: function (r) { return r.tiers[1].hold_days; },
    implied: function (r) { return r.implied_value_usd; }
  };
  function renderBoard(s) {
    app.innerHTML = '';
    app.appendChild(verifyStrip());
    var pristine = s.lane === 'all' && s.cat === 'all' && s.chain === 'all' && !s.q && s.sort === 'rank';
    if (pristine) { app.appendChild(hero()); app.appendChild(howToRead()); }
    var cats = [], chains = [], seenC = {}, seenH = {};
    D.rows.forEach(function (r) {
      var c = r.category || 'Uncategorised';
      if (!seenC[c]) { seenC[c] = 1; cats.push(c); }
      r.chains.forEach(function (ch) { if (!seenH[ch]) { seenH[ch] = 1; chains.push(ch); } });
    });
    cats.sort(); chains.sort();
    function go(patch) { location.hash = boardHash(Object.assign({}, s, patch)); }
    var search = el('input', { type: 'search', placeholder: 'Search name or slug', value: s.q });
    search.addEventListener('change', function () { go({ q: search.value }); });
    var catSel = select(cats, s.cat, 'All categories');
    catSel.addEventListener('change', function () { go({ cat: catSel.value }); });
    var chainSel = select(chains, s.chain, 'All chains');
    chainSel.addEventListener('change', function () { go({ chain: chainSel.value }); });
    function chip(label, lane, cls) {
      return el('button', { class: 'chip ' + (cls || ''), 'aria-pressed': s.lane === lane ? 'true' : 'false', onclick: function () { go({ lane: lane }); } }, label);
    }
    var controls = el('div', { class: 'controls' },
      el('div', { class: 'chips' },
        chip('All pre-token (' + D.counts.ranked + ')', 'all'),
        chip('Watchlist lane (' + D.counts.watchlist_covered + '/' + D.counts.watchlist_total + ')', 'watchlist', 'amber'),
        chip('Early lane (' + D.counts.early + ')', 'early'),
        el('button', { class: 'chip', 'aria-pressed': 'false', onclick: function () { location.hash = '#live'; } }, 'Live tokens (peer evidence)')),
      search, catSel, chainSel);
    app.appendChild(controls);

    var rows = D.rows.filter(function (r) {
      if (s.lane !== 'all' && r.lane !== s.lane) return false;
      if (s.cat !== 'all' && (r.category || 'Uncategorised') !== s.cat) return false;
      if (s.chain !== 'all' && r.chains.indexOf(s.chain) < 0) return false;
      if (s.q && (r.name + ' ' + r.slug).toLowerCase().indexOf(s.q.toLowerCase()) < 0) return false;
      return true;
    });
    var key = SORTS[s.sort] || SORTS.rank;
    rows = rows.slice().sort(function (a, b) { return (key(a) - key(b)) * (s.sort === 'rank' ? 1 : s.dir) || a.rank - b.rank; });
    var active = [];
    if (s.lane !== 'all') active.push(s.lane + ' lane');
    if (s.cat !== 'all') active.push('category ' + s.cat);
    if (s.chain !== 'all') active.push('chain ' + s.chain);
    if (s.q) active.push('search \u201c' + s.q + '\u201d');
    if (s.sort !== 'rank') active.push('sorted by ' + s.sort + ' ' + (s.dir === 1 ? 'ascending' : 'descending'));
    app.appendChild(el('p', { class: 'count-line' },
      'Showing ', el('b', { text: rows.length + ' of ' + D.rows.length }), ' ranked pre-token protocols',
      active.length ? ' \u00b7 filter active: ' + active.join(' \u00b7 ') : '',
      '. Click a column header to sort, a row for its detail: decomposition, traded peers, full farm plan.'));
    var head = [['rank', '#'], ['name', 'Protocol'], ['tvl', 'TVL'], ['growth', '7d TVL'], ['age', 'No token for'],
      ['multiple', 'Peer evidence'], ['farm', 'Farm plan (3 budgets)'], ['implied', 'Implied value']];
    var thead = el('thead', null, el('tr', null, head.map(function (h) {
      var sorted = s.sort === h[0];
      return el('th', { class: (h[0] === 'tvl' || h[0] === 'growth' || h[0] === 'age' || h[0] === 'multiple' || h[0] === 'farm' || h[0] === 'implied' ? 'num ' : '') + (sorted ? 'sorted' : ''), onclick: function () {
        if (h[0] === 'name') return;
        go({ sort: h[0], dir: sorted && s.dir === -1 ? 'asc' : 'desc' });
      } }, h[1] + (sorted ? (s.dir === -1 ? ' \u25bc' : ' \u25b2') : ''));
    })));
    var tbody = el('tbody', null, rows.map(function (r) {
      var m = r.model, std = r.tiers[1];
      return el('tr', { onclick: function () { location.hash = '#p/' + encodeURIComponent(r.slug); } },
        el('td', { class: 'rank', text: String(r.rank) }),
        el('td', null,
          el('span', { class: 'pname', text: r.name }),
          el('span', { class: 'lane ' + r.lane, text: r.lane === 'watchlist' ? 'WATCHLIST' : 'EARLY' }),
          el('div', { class: 'pcat', text: (r.category || 'Uncategorised') + ' \u00b7 ' + (r.chains.slice(0, 3).join(', ') || 'chain unrecorded') }),
          el('div', { class: 'pverdict', text: r.verdict || '' })),
        el('td', { class: 'num', text: usd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg'), text: pct(r.change_7d) }),
        el('td', { class: 'num', text: ageText(r.age_days) }),
        el('td', { class: 'num evidence' },
          el('span', { class: 'mult', text: mult(m.peer_multiple) + ' used' }),
          el('span', { class: 'ev-sub', text: 'median ' + mult(m.category_median_multiple) + ' \u00b7 ' + m.peer_count + ' peer' + (m.peer_count === 1 ? '' : 's') + ' \u00b7 ' + m.evidence_grade })),
        el('td', { class: 'num farmcell' },
          el('span', { class: 'farm-main', text: 'Std $' + nf.format(std.total_cash_usd) + ' \u00b7 ' + std.hold_days + 'd' }),
          el('span', { class: 'ev-sub', text: 'Scout $' + nf.format(r.tiers[0].total_cash_usd) + ' \u00b7 Committed $' + nf.format(r.tiers[2].total_cash_usd) })),
        el('td', { class: 'num implied', text: usd(r.implied_value_usd) }));
    }));
    app.appendChild(el('table', { class: 'board' }, thead, tbody));
    app.appendChild(modelPanel());
  }
  function select(options, value, allLabel) {
    var sel = el('select', null,
      [el('option', { value: 'all', text: allLabel })].concat(options.map(function (o) { return el('option', { value: o, text: o }); })));
    sel.value = value;
    return sel;
  }
  function modelPanel() {
    var c = D.constants;
    var cats = D.categories.filter(function (x) { return x.peer_count > 0; }).slice(0, 14);
    var table = el('table', { class: 'peers' },
      el('thead', null, el('tr', null,
        el('th', { text: 'Category' }), el('th', { class: 'num', text: 'Traded peers' }),
        el('th', { class: 'num', text: 'Median mcap / TVL' }), el('th', { class: 'num', text: 'Category weight' }),
        el('th', { class: 'num', text: 'Multiple used (shrunk)' }))),
      el('tbody', null, cats.map(function (x) {
        return el('tr', null,
          el('td', { text: x.category }),
          el('td', { class: 'num', text: String(x.peer_count) }),
          el('td', { class: 'num', text: mult(x.median_multiple) }),
          el('td', { class: 'num', text: Math.round(x.shrink_weight_category * 100) + '%' }),
          el('td', { class: 'num', text: mult(x.used_multiple) }));
      })));
    return el('section', { class: 'model-panel' },
      el('h2', { text: 'How a value is made \u2014 model ' + D.model_version + ' (v5: evidence shown)' }),
      el('p', null,
        'For each category, the traded protocols in the snapshot give a market multiple, market cap over TVL. A pre-token protocol starts at ',
        el('code', { text: 'TVL x category median multiple' }),
        ', with the median shrunk toward the market-wide median (' + c.global_median_multiple.toFixed(3) + 'x) by ',
        el('code', { text: '(n x median + ' + c.shrink_k + ' x market) / (n + ' + c.shrink_k + ')' }),
        ' so a category with one traded peer borrows strength from all ' + D.counts.live + ' instead of swinging on one name \u2014 and every row now states that split as a category weight, an evidence grade (strong \u22658 peers, moderate \u22653, thin 1\u20132, market-only 0) and a sensitivity pair: the same row priced at the market median alone and at its raw category median. Then growth: ',
        el('code', { text: '1 + clamp(7d change, -60%, +120%) x ' + c.growth_weight }),
        ', and maturity: ', el('code', { text: c.maturity_floor + ' + ' + c.maturity_range + ' x min(age, 1095d) / 1095' }),
        ', because a protocol that has run longer with no token has the longer record to price. Categories with no traded peer use the market median outright and say so.'),
      table,
      el('p', { class: 'note', text: 'Multiples above 25x are dropped from the medians as data errors, and a recorded market cap of exactly $0 is never used as evidence. An unreported 7-day change scores a neutral growth factor of 1; an unrecorded listing date scores the 365-day default age. Wrapped, staked and bridged products of tokens that already trade (bridge and staking categories, wrapped/staked/staking name words, version markers, exchange prefixes) are set aside unranked \u2014 ' + D.counts.products + ' of them here \u2014 because a product of a traded token is not a launch still to come. Farm totals are capital plus estimated gas for setup, entry/exit and one qualifying action a week across the hold; they are the plan\u2019s own estimates from the protocol\u2019s chain and age, stated so a reader can budget before starting.' }));
  }

  // ---- detail view ----
  function renderDetail(slug) {
    var r = bySlug[slug];
    app.innerHTML = '';
    if (!r) { app.appendChild(el('p', { text: 'No protocol by that slug is on the board.' })); return; }
    var m = r.model;
    var weightPct = Math.round(m.shrink_weight_category * 100);
    app.appendChild(el('button', { class: 'back', onclick: function () { location.hash = '#board'; } }, '< Back to the board'));
    app.appendChild(el('div', { class: 'detail-head' },
      el('h1', { text: r.name }),
      el('span', { class: 'lane ' + r.lane, text: r.lane === 'watchlist' ? 'WATCHLIST LANE' : 'EARLY LANE' }),
      el('span', { class: 'big-value', text: usd(r.implied_value_usd) })));
    app.appendChild(el('p', { class: 'verdict' }, el('b', { text: 'Rank #' + r.rank + ' of ' + D.rows.length + '. ' }), r.verdict));
    var decomp = el('table', { class: 'kv' },
      kv('TVL (snapshot)', usd(r.tvl_usd)),
      kv('Category', (r.category || 'Uncategorised') + ' \u2014 ' + m.peer_count + ' traded peer' + (m.peer_count === 1 ? '' : 's') + ', evidence ' + m.evidence_grade, true),
      kv('Category median multiple', mult(m.category_median_multiple)),
      kv('Market median multiple', mult(m.global_median_multiple)),
      kv('Shrinkage split', weightPct + '% category / ' + (100 - weightPct) + '% market', true),
      kv('Peer multiple used (shrunk)', mult(m.peer_multiple)),
      kv('Base value = TVL x multiple', usd(m.base_value_usd)),
      kv('7-day TVL change', pct(m.growth_pct)),
      kv('Growth factor', 'x ' + m.growth_factor.toFixed(4)),
      kv('Age with no token', (m.age_days === null ? 'unrecorded (365d default)' : m.age_days + ' days (' + ageText(m.age_days) + ')')),
      kv('Maturity factor', 'x ' + m.maturity_factor.toFixed(4)),
      el('tr', { class: 'total' }, el('th', { text: 'Implied value' }), el('td', { text: usd(r.implied_value_usd) })),
      kv('Sensitivity: at market median', usd(m.value_at_market_median_usd)),
      kv('Sensitivity: at raw category median', m.value_at_category_median_usd === null ? 'no traded peer in category' : usd(m.value_at_category_median_usd), m.value_at_category_median_usd === null));
    var peers = r.top_peers.length ? el('table', { class: 'peers' },
      el('thead', null, el('tr', null, el('th', { text: 'Traded peer' }), el('th', { class: 'num', text: 'TVL' }), el('th', { class: 'num', text: 'Market cap' }), el('th', { class: 'num', text: 'Multiple' }))),
      el('tbody', null, r.top_peers.map(function (p) {
        return el('tr', null, el('td', { text: p.name }), el('td', { class: 'num', text: usd(p.tvl_usd) }), el('td', { class: 'num', text: usd(p.mcap_usd) }), el('td', { class: 'num', text: mult(p.multiple) }));
      }))) : el('p', { class: 'note', text: 'No protocol in this category records a traded token, so the market median multiple carries the row; the decomposition above shows it and the evidence grade says market-only.' });
    var tiers = el('div', { class: 'tiers' }, r.tiers.map(function (t) {
      return el('div', { class: 'tier' },
        el('h3', null, t.name + ' ', el('span', { text: '$' + nf.format(t.total_cash_usd) + ' cash' })),
        el('p', { class: 'tier-math', text: '$' + nf.format(t.capital_usd) + ' capital + ~$' + nf.format(t.gas_usd) + ' gas \u00b7 hold ' + t.hold_days + ' days \u00b7 ' + t.weekly_actions + ' weekly actions' }),
        el('ol', null, t.steps.map(function (st) {
          return el('li', null, st.action, el('i', { text: 'Cost: ' + st.cost + ' \u00b7 Time: ' + st.time }));
        })));
    }));
    app.appendChild(el('div', { class: 'cols' },
      el('div', null,
        el('section', { class: 'card' }, el('h2', null, 'The arithmetic ', el('span', { text: 'model ' + D.model_version })), decomp),
        el('section', { class: 'card' }, el('h2', { text: 'The evidence: traded peers in ' + (r.category || 'this category') }), peers)),
      el('div', null,
        el('section', { class: 'card' },
          el('h2', null, 'The record ', el('span', { text: 'from the snapshot' })),
          el('table', { class: 'kv' },
            kv('Chains', r.chains.join(', ') || 'unrecorded', true),
            kv('Tracked since', r.listed_at || 'unrecorded', true),
            kv('Token', 'none recorded \u2014 that is the point of the radar', true),
            kv('Watchlist floor', usd(D.floor_usd)))),
        el('section', { class: 'card' },
          el('h2', null, 'Farm plan ', el('span', { text: 'three budgets, total cash and duration' })), tiers,
          el('p', { class: 'note', text: 'Totals are capital plus estimated gas across the whole hold. The Standard tier is the plan board.json carries; Scout and Committed run the same five steps at their own capital.' })))));
  }
  function kv(k, v, plain) { return el('tr', null, el('th', { text: k }), el('td', { class: plain ? 'plain' : '', text: v })); }

  // ---- live view: tokenised protocols, apart from the pre-token ranking ----
  function renderLive() {
    app.innerHTML = '';
    app.appendChild(verifyStrip());
    app.appendChild(el('div', { class: 'controls' },
      el('button', { class: 'chip', 'aria-pressed': 'false', onclick: function () { location.hash = '#board'; } }, '< Back to the pre-token board'),
      el('span', { class: 'count-line', text: 'These ' + D.counts.live + ' protocols already trade (top ' + D.live.length + ' by market cap shown). They are never ranked as launches; they are the evidence the peer multiples are read from, kept apart from the ' + D.counts.ranked + ' pre-token rows.' })));
    var tbody = el('tbody', null, D.live.map(function (p) {
      return el('tr', null,
        el('td', null, el('span', { class: 'pname', text: p.name }), el('div', { class: 'pcat', text: (p.category || 'Uncategorised') + ' \u00b7 ' + (p.chains.slice(0, 3).join(', ') || '') })),
        el('td', { class: 'num', text: usd(p.tvl_usd) }),
        el('td', { class: 'num ' + (p.change_7d === null ? '' : p.change_7d >= 0 ? 'pos' : 'neg'), text: pct(p.change_7d) }),
        el('td', { class: 'num', text: usd(p.mcap_usd) }),
        el('td', { class: 'num mult', text: mult(p.multiple) }));
    }));
    app.appendChild(el('table', { class: 'board' },
      el('thead', null, el('tr', null,
        el('th', { text: 'Traded protocol (token live)' }), el('th', { class: 'num', text: 'TVL' }), el('th', { class: 'num', text: '7d TVL' }),
        el('th', { class: 'num', text: 'Market cap (the market\u2019s own value)' }), el('th', { class: 'num', text: 'mcap / TVL' }))),
      tbody));
  }

  function render() {
    var r = route();
    if (r.view === 'detail') renderDetail(r.slug);
    else if (r.view === 'live') renderLive();
    else renderBoard(r);
    app.setAttribute('aria-busy', 'false');
    window.scrollTo(0, 0);
  }
  var foot = document.getElementById('footline');
  if (foot) foot.textContent = 'Token Radar v5 \u00b7 model ' + D.model_version + ' \u00b7 ' + D.counts.ranked + ' pre-token protocols ranked from the snapshot of ' + D.as_of + ' (' + D.source + '). Implied values are this entry\u2019s own model claims, not predictions that a token will be issued.';
  window.addEventListener('hashchange', render);
  render();
})();
