/* Board insights: category leaders, concentration, evidence-grade
   coverage, Standard farm distribution — from window.RADAR, in the
   browser, defensively, with zero network access. */
(function () {
  'use strict';
  var MAX_LEADERS = 14, TOP_N = 10;

  function isObj(v) { return v !== null && typeof v === 'object'; }
  function num(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string') {
      var c = v.replace(/[$,\s]/g, ''), p = Number(c);
      if (c !== '' && isFinite(p)) return p;
    }
    return null;
  }
  function pick(row, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (row[keys[i]] != null) return row[keys[i]];
    }
  }
  function esc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function trim0(v) {
    return v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)
      .replace(/\.0+$/, '').replace(/(\.\d)0$/, '$1');
  }
  function money(v) {
    if (v == null || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a >= 1e9) return '$' + trim0(v / 1e9) + 'B';
    if (a >= 1e6) return '$' + trim0(v / 1e6) + 'M';
    if (a >= 1e3) return '$' + trim0(v / 1e3) + 'K';
    return '$' + Math.round(v).toLocaleString('en-US');
  }
  function pct(part, whole) {
    return whole ? (100 * part / whole).toFixed(1) + '%' : '—';
  }
  function int(v) { return Math.round(v).toLocaleString('en-US'); }
  function median(s) {
    if (!s.length) return null;
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function sum(list) {
    return list.reduce(function (s, v) { return s + v; }, 0);
  }

  /* payload */
  var ROW_KEYS = ['rows', 'board', 'protocols', 'items', 'entries',
    'results', 'data', 'rankings', 'list'];
  function extractRows(radar) {
    if (Array.isArray(radar)) return radar;
    if (!isObj(radar)) return [];
    for (var i = 0; i < ROW_KEYS.length; i++) {
      if (Array.isArray(radar[ROW_KEYS[i]])) return radar[ROW_KEYS[i]];
    }
    var best = [];
    Object.keys(radar).forEach(function (k) {
      var v = radar[k];
      if (Array.isArray(v) && v.length > best.length && v.some(isObj)) {
        best = v;
      }
    });
    return best;
  }

  var NAME = ['name', 'protocol', 'title', 'slug', 'id'];
  var CAT = ['category', 'lane', 'sector', 'vertical', 'group'];
  var IMPLIED = ['implied_value_usd', 'impliedValueUsd', 'implied_value',
    'implied_fdv_usd', 'impliedFdvUsd', 'implied', 'value_usd', 'fdv_usd'];
  var GRADE = ['evidence_grade', 'evidenceGrade', 'grade', 'evidence',
    'confidence_grade', 'confidence'];
  var COST = ['total_cash_usd', 'cost_usd', 'total_cost_usd', 'cost',
    'monthly_cost_usd', 'total_usd', 'usd', 'amount_usd', 'spend_usd'];

  /* Farm tiers: nested, array, or flat standard_* columns. */
  function costOf(rec) {
    if (!isObj(rec)) return num(rec);
    for (var i = 0; i < COST.length; i++) {
      var v = num(rec[COST[i]]);
      if (v !== null) return v;
    }
    return null;
  }
  function findStandard(node, depth) {
    if (!isObj(node) || depth > 4) return null;
    if (typeof node.name === 'string' &&
        node.name.toLowerCase().indexOf('standard') !== -1) {
      var named = costOf(node);
      if (named !== null) return named;
    }
    var keys = Object.keys(node), i, found;
    for (i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase().indexOf('standard') !== -1) {
        found = costOf(node[keys[i]]);
        if (found !== null) return found;
      }
    }
    for (i = 0; i < keys.length; i++) {
      if (isObj(node[keys[i]])) {
        found = findStandard(node[keys[i]], depth + 1);
        if (found !== null) return found;
      }
    }
    return null;
  }
  function standardCost(row) {
    var flat = num(pick(row, ['standard_cost_usd',
      'farm_standard_cost_usd', 'standard_farm_usd']));
    if (flat !== null) return flat;
    var boxes = ['farm_tiers', 'farmTiers', 'tiers', 'farm', 'farming',
      'farm_costs', 'costs'];
    for (var i = 0; i < boxes.length; i++) {
      if (isObj(row[boxes[i]])) {
        var found = findStandard(row[boxes[i]], 0);
        if (found !== null) return found;
      }
    }
    return findStandard(row, 0);
  }
  function normalise(row, i) {
    if (!isObj(row)) return null;
    var name = pick(row, NAME), cat = pick(row, CAT), grade = pick(row, GRADE);
    if (grade === undefined && isObj(row.model)) {
      grade = pick(row.model, GRADE);
    }
    if (grade === undefined && isObj(row.evidence)) {
      grade = pick(row.evidence, GRADE);
    }
    return {
      name: name === undefined ? 'Protocol ' + (i + 1) : String(name),
      category: cat === undefined ? 'Uncategorised' : String(cat),
      implied: num(pick(row, IMPLIED)),
      grade: grade === undefined ? null : String(grade),
      standardCost: standardCost(row)
    };
  }

  /* aggregates */
  function leaders(rows) {
    var byCat = {};
    rows.forEach(function (row) {
      if (row.implied === null) return;
      var cur = byCat[row.category];
      if (!cur) {
        byCat[row.category] = { category: row.category, leader: row,
          count: 1, total: row.implied };
      } else {
        cur.count += 1;
        cur.total += row.implied;
        if (row.implied > cur.leader.implied) cur.leader = row;
      }
    });
    return Object.keys(byCat).map(function (k) { return byCat[k]; })
      .sort(function (a, b) { return b.leader.implied - a.leader.implied; });
  }
  function gradeCoverage(rows) {
    var counts = {}, graded = 0;
    rows.forEach(function (row) {
      if (!row.grade || !row.grade.trim()) return;
      var label = row.grade.trim();
      counts[label] = (counts[label] || 0) + 1;
      graded += 1;
    });
    var order = ['STRONG', 'MODERATE', 'THIN', 'MARKET-ONLY',
      'A', 'B', 'C', 'D', 'E', 'F'];
    var labels = Object.keys(counts).sort(function (a, b) {
      var ia = order.indexOf(a.toUpperCase());
      var ib = order.indexOf(b.toUpperCase());
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return counts[b] - counts[a];
    });
    return { labels: labels, counts: counts, graded: graded };
  }
  function concentration(rows) {
    var values = rows.map(function (r) { return r.implied; })
      .filter(function (v) { return v !== null && v > 0; })
      .sort(function (a, b) { return b - a; });
    var total = sum(values);
    return {
      priced: values.length, total: total,
      topN: Math.min(TOP_N, values.length),
      topShare: total ? sum(values.slice(0, TOP_N)) / total : 0,
      topOne: total && values.length ? values[0] / total : 0,
      topThree: total ? sum(values.slice(0, 3)) / total : 0,
      medianImplied: median(values.slice().sort(function (a, b) {
        return a - b;
      }))
    };
  }
  function farmSummary(rows) {
    var costs = rows.map(function (r) { return r.standardCost; })
      .filter(function (v) { return v !== null && v >= 0; })
      .sort(function (a, b) { return a - b; });
    if (!costs.length) return null;
    return { count: costs.length, min: costs[0],
      max: costs[costs.length - 1], median: median(costs) };
  }

  /* rendering */
  var CSS =
    '#insights{max-width:1180px;margin:28px auto 8px;padding:0 20px}' +
    '.ins-card{border:1px solid rgba(128,140,160,.35);border-radius:14px;padding:20px 22px;background:rgba(128,140,160,.06)}' +
    '.ins-card h2{margin:0 0 4px;font-size:20px}' +
    '.ins-sub{margin:0 0 16px;opacity:.75;font-size:13px}' +
    '.ins-kpis{display:grid;gap:12px;margin-bottom:20px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}' +
    '.ins-kpi{border:1px solid rgba(128,140,160,.3);border-radius:10px;padding:12px 14px}' +
    '.ins-kpi b{display:block;font-size:22px;margin:2px 0}' +
    '.ins-kpi span{font-size:11px;text-transform:uppercase;letter-spacing:.08em;opacity:.7}' +
    '.ins-kpi small{opacity:.75;font-size:12px}' +
    '.ins-grid{display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}' +
    '.ins-card h3{margin:0 0 10px;font-size:14px;text-transform:uppercase;letter-spacing:.07em;opacity:.85}' +
    '.ins-card table{width:100%;border-collapse:collapse;font-size:13px}' +
    '.ins-card td,.ins-card th{padding:5px 6px;text-align:left;border-bottom:1px solid rgba(128,140,160,.22)}' +
    '.ins-card .num{text-align:right;white-space:nowrap}' +
    '.ins-bar-row{display:grid;align-items:center;gap:10px;grid-template-columns:92px 1fr 92px;margin:6px 0;font-size:13px}' +
    '.ins-bar{height:10px;border-radius:5px;overflow:hidden;background:rgba(128,140,160,.25)}' +
    '.ins-bar i{display:block;height:100%;background:linear-gradient(90deg,#d9a441,#f0c96a)}' +
    '.ins-note{margin:18px 0 0;font-size:12.5px;line-height:1.55;opacity:.8}' +
    '.ins-empty{opacity:.75;font-size:13px}';

  function kpi(label, value, detail) {
    return '<div class="ins-kpi"><span>' + esc(label) + '</span><b>' +
      esc(value) + '</b><small>' + esc(detail) + '</small></div>';
  }
  function leadersTable(list, total) {
    if (!list.length) {
      return '<p class="ins-empty">No priced rows in this snapshot.</p>';
    }
    var shown = list.slice(0, MAX_LEADERS);
    var html = '<table><thead><tr><th>Category</th><th>Leader</th>' +
      '<th class="num">Implied</th><th class="num">Share</th></tr>' +
      '</thead><tbody>';
    shown.forEach(function (e) {
      html += '<tr><td>' + esc(e.category) + ' <small>(' + e.count +
        ')</small></td><td>' + esc(e.leader.name) +
        '</td><td class="num">' + money(e.leader.implied) +
        '</td><td class="num">' + pct(e.leader.implied, total) +
        '</td></tr>';
    });
    html += '</tbody></table>';
    if (list.length > shown.length) {
      html += '<p class="ins-note">Plus ' + (list.length - shown.length) +
        ' smaller categories, led by lower implied values.</p>';
    }
    return html;
  }
  function gradeBars(cov, totalRows) {
    if (!cov.graded) {
      return '<p class="ins-empty">No evidence grades in this snapshot.</p>';
    }
    var max = Math.max.apply(null, cov.labels.map(function (l) {
      return cov.counts[l];
    }));
    var html = '';
    cov.labels.forEach(function (label) {
      var count = cov.counts[label];
      var width = max ? Math.max(2, 100 * count / max) : 0;
      html += '<div class="ins-bar-row"><strong>' + esc(label) +
        '</strong><div class="ins-bar"><i style="width:' +
        width.toFixed(1) + '%"></i></div><span>' + int(count) + ' · ' +
        pct(count, totalRows) + '</span></div>';
    });
    if (totalRows > cov.graded) {
      html += '<p class="ins-note">' + int(totalRows - cov.graded) +
        ' of ' + int(totalRows) + ' rows carry no evidence grade.</p>';
    }
    return html;
  }
  function farmBlock(farm, totalRows) {
    if (!farm) {
      return '<p class="ins-empty">No Standard farm costs in this ' +
        'snapshot.</p>';
    }
    var pairs = [
      ['Median', money(farm.median)],
      ['Cheapest', money(farm.min)],
      ['Most expensive', money(farm.max)],
      ['Coverage', int(farm.count) + ' of ' + int(totalRows) + ' protocols']
    ];
    var html = '<table><tbody>';
    pairs.forEach(function (pair) {
      html += '<tr><td>' + esc(pair[0]) + '</td><td class="num">' +
        esc(pair[1]) + '</td></tr>';
    });
    return html + '</tbody></table><p class="ins-note">Median = planning ' +
      'number; min–max shows the expensive tail.</p>';
  }
  function render(panel, rows) {
    var conc = concentration(rows);
    var farm = farmSummary(rows);
    var kpis = [
      kpi('Protocols on board', int(rows.length),
        int(conc.priced) + ' with an implied value'),
      kpi('Total implied value', money(conc.total),
        'summed across priced rows'),
      kpi('Top ' + conc.topN + ' share',
        pct(conc.topShare * conc.total, conc.total),
        'of total implied value'),
      kpi('Median implied', money(conc.medianImplied), 'typical protocol'),
      kpi('Standard farm median', farm ? money(farm.median) : '—',
        farm ? 'across ' + int(farm.count) + ' protocols'
             : 'not in this snapshot')
    ].join('');
    var concNote = conc.priced
      ? '<p class="ins-note">Concentration: largest name ' +
        pct(conc.topOne * conc.total, conc.total) + ' of board total, ' +
        'top 3 ' + pct(conc.topThree * conc.total, conc.total) +
        ', top ' + conc.topN + ' ' +
        pct(conc.topShare * conc.total, conc.total) +
        '; median priced protocol ' + money(conc.medianImplied) +
        ' — the total is carried by a short head.</p>'
      : '';
    panel.innerHTML = '<style>' + CSS + '</style>' +
      '<section class="ins-card" aria-label="Board insights">' +
      '<h2>Board insights</h2>' +
      '<p class="ins-sub">From the same snapshot as the board above.</p>' +
      '<div class="ins-kpis">' + kpis + '</div>' +
      '<div class="ins-grid"><div><h3>Category leaders</h3>' +
      leadersTable(leaders(rows), conc.total) + '</div>' +
      '<div><h3>Evidence grade coverage</h3>' +
      gradeBars(gradeCoverage(rows), rows.length) +
      '<h3 style="margin-top:20px">Standard farm tier</h3>' +
      farmBlock(farm, rows.length) + '</div></div>' + concNote +
      '<p class="ins-note">Method: implied value prices each protocol ' +
      'off multiples paid for its traded peers, so a leader is only as ' +
      'solid as its peer set and grade. Read concentration as risk: a ' +
      'category sitting in one name breaks if that comparison is ' +
      'wrong. Farm = snapshot Standard tier, as a distribution.</p>' +
      '</section>';
  }

  /* mounting */
  var attempts = 0;
  function mount() {
    var panel = document.getElementById('insights');
    if (!panel) return;
    var rows = extractRows(window.RADAR).map(normalise)
      .filter(function (r) { return r !== null; });
    if (!rows.length && attempts < 20) {
      attempts += 1;
      window.setTimeout(mount, 150);
      return;
    }
    render(panel, rows);
    /* Panel sits outside #app; repaint once if ever cleared. */
    if (window.MutationObserver && !panel.dataset.insightsWatched) {
      panel.dataset.insightsWatched = '1';
      var observer = new MutationObserver(function () {
        if (!panel.firstChild) {
          observer.disconnect();
          render(panel, rows);
        }
      });
      observer.observe(panel, { childList: true });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
