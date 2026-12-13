// Token Radar, model radar-3: a peer-multiple valuation for pre-token protocols, with its
// evidence shown. Edition v5 of the entry.
//
// Where radar-1 priced every protocol off one flat TVL multiple, radar-2 prices each protocol off
// the market's own verdict on its category. radar-3 keeps that pricing and adds the audit layer a
// reader needs to trust or discount it: every row states how much of its multiple is its own
// category's evidence and how much is borrowed from the market (the shrinkage weight), what the
// same protocol would be worth at the raw category median and at the market median alone (the
// sensitivity pair), and an evidence grade from the traded-peer count. The farm plan likewise
// carries a total cash figure per tier (capital plus estimated gas over the whole hold), not
// just a capital headline. The snapshot carries 128 protocols whose token already
// trades with a recorded market cap above zero (a recorded cap of exactly $0 is a data artifact,
// not a verdict, and is never used as evidence); for each category, the median of their
// market-cap-to-TVL
// multiples is what the market currently pays for a dollar of TVL in that line of work. A pre-token
// protocol's base value is its TVL times its category's multiple, shrunk toward the market-wide
// median when the category has few traded peers, so a thin category borrows strength from the whole
// market instead of swinging on one or two names. Two adjustments follow, both from the snapshot's
// own figures: a growth factor from the protocol's seven-day TVL change, and a maturity factor from
// how long it has run with no token. Every number a row carries is decomposed on the row itself, so
// the dashboard can show the arithmetic instead of asking to be believed.
//
//   peers(cat)   = live protocols in cat with a market cap, multiple = mcap / tvl (above 25 dropped)
//   multiple     = (n x median(peers) + SHRINK_K x global_median) / (n + SHRINK_K), n = peer count
//   base         = tvl_usd x multiple
//   growthMult   = 1 + clamp(change_7d, -60, 120) / 100 x GROWTH_WEIGHT   (unreported change: 1)
//   maturityMult = 0.75 + 0.35 x min(age_days, 1095) / 1095               (unknown age: 365 days)
//   implied      = max(1, round(base x growthMult x maturityMult))
//
// No protocol name is ever special-cased: the same functions score every row, and the protocols
// whose token already trades are set aside as the peer evidence, never ranked as if still to come.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** radar-3's constants, stated on the dashboard's model panel and changeable in one place. */
export const MODEL_VERSION = 'radar-3';
export const SHRINK_K = 4;
export const MULTIPLE_CAP = 25;
export const GROWTH_WEIGHT = 0.45;
export const GROWTH_FLOOR = -60;
export const GROWTH_CAP = 120;
export const MATURITY_FLOOR = 0.75;
export const MATURITY_RANGE = 0.35;
export const MATURITY_DAYS = 1095;
export const UNKNOWN_AGE_DAYS = 365;
/** How many traded protocols the dashboard's Live token view carries, by market cap. */
export const LIVE_ROWS = 30;

/** One traded protocol used as valuation evidence for its category. */
export interface Peer {
  slug: string;
  name: string;
  tvl_usd: number;
  mcap_usd: number;
  multiple: number;
}

/** A category's peer evidence: how many traded peers, their median multiple, and the shrunk one used. */
export interface CategoryMultiple {
  category: string;
  peer_count: number;
  median_multiple: number | null;
  used_multiple: number;
  peers: Peer[];
}

/** The full decomposition of one row's implied value: every input the dashboard shows. */
export interface Decomposition {
  peer_multiple: number;
  category_median_multiple: number | null;
  global_median_multiple: number;
  peer_count: number;
  /** Share of the used multiple that is the category's own evidence: n / (n + SHRINK_K). */
  shrink_weight_category: number;
  /** How much traded-peer evidence stands behind the multiple. */
  evidence_grade: 'strong' | 'moderate' | 'thin' | 'market-only';
  base_value_usd: number;
  /** Sensitivity: the same TVL, growth and maturity priced at the market median alone. */
  value_at_market_median_usd: number;
  /** Sensitivity: priced at the category's raw median, unshrunk; null with no traded peer. */
  value_at_category_median_usd: number | null;
  growth_pct: number | null;
  growth_factor: number;
  maturity_factor: number;
  age_days: number | null;
}

/** One farm step inside a tier: the action, what it costs, how long it takes. */
export interface FarmStep {
  action: string;
  cost: string;
  time: string;
}

/** One budget tier of a farm plan: a capital level, its total cash cost, its duration, its steps. */
export interface FarmTier {
  name: string;
  capital_usd: number;
  /** Estimated gas over the whole plan: setup, entry/exit and one action a week through the hold. */
  gas_usd: number;
  /** Capital plus gas: the cash a reader must actually have ready. */
  total_cash_usd: number;
  hold_days: number;
  weekly_actions: number;
  steps: FarmStep[];
}

/** One row of board.json. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  lane: 'watchlist' | 'early';
  age_days: number | null;
  implied_value_usd: number;
  model: Decomposition;
  verdict: string;
  farm_steps: string[];
}

/** The dashboard's compact row: the board row plus the tiered plan and the category's top peers. */
export interface RadarRow extends BoardRow {
  tiers: FarmTier[];
  top_peers: Peer[];
}

/** A traded protocol for the Live token view: the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number;
  multiple: number;
  change_7d: number | null;
}

/** Everything the dashboard renders. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  constants: {
    shrink_k: number;
    growth_weight: number;
    growth_floor: number;
    growth_cap: number;
    maturity_floor: number;
    maturity_range: number;
    maturity_days: number;
    global_median_multiple: number;
  };
  counts: {
    protocols: number;
    ranked: number;
    watchlist: number;
    watchlist_total: number;
    watchlist_covered: number;
    early: number;
    live: number;
    live_with_mcap: number;
    products: number;
    set_aside: number;
  };
  categories: { category: string; peer_count: number; median_multiple: number | null; used_multiple: number; shrink_weight_category: number }[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** Whole days from `listedAt` to `asOf`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a non-empty list. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/**
 * The house's own product rule, the one that builds the watchlist: a wrapped, staked or bridged
 * product of a token that already trades is not a token that does not exist yet, so it is set
 * aside with the traded set, never ranked as a launch. WBTC is the rules' own example. The rule
 * reads only snapshot fields: the category, and the name's words, version marker and opening word.
 */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a pre-token protocol is a wrapped, staked or bridged product of a token that trades. */
export function isProductOfTraded(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return true;
  return WRAPPED_WORD.test(p.name) || VERSIONED.test(p.name) || EXCHANGE_PREFIX.test(p.name);
}

/** Whether a protocol is one the board may rank: pre-token, and not a product of a traded token. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && !isProductOfTraded(p);
}

/** The traded protocols of one category, largest market cap first, absurd multiples dropped. */
function peersOf(protocols: SnapshotProtocol[], category: string | null): Peer[] {
  return protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category === category)
    .map((p) => ({ slug: p.slug, name: p.name, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd!, multiple: p.mcap_usd! / p.tvl_usd }))
    .filter((peer) => peer.multiple <= MULTIPLE_CAP)
    .sort((a, b) => b.mcap_usd - a.mcap_usd || (a.slug < b.slug ? -1 : 1));
}

/** Every category's peer evidence plus the market-wide median multiple. */
export function categoryMultiples(snapshot: Snapshot): { byCategory: Map<string | null, CategoryMultiple>; globalMedian: number } {
  const allMultiples: number[] = [];
  for (const p of snapshot.protocols) {
    if (!isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0) {
      const m = p.mcap_usd / p.tvl_usd;
      if (m <= MULTIPLE_CAP) allMultiples.push(m);
    }
  }
  const globalMedian = allMultiples.length > 0 ? median(allMultiples) : 0.2;
  const categories = new Set<string | null>(snapshot.protocols.map((p) => p.category));
  const byCategory = new Map<string | null, CategoryMultiple>();
  for (const category of categories) {
    const peers = peersOf(snapshot.protocols, category);
    const med = peers.length > 0 ? median(peers.map((peer) => peer.multiple)) : null;
    const used = med === null ? globalMedian : (peers.length * med + SHRINK_K * globalMedian) / (peers.length + SHRINK_K);
    byCategory.set(category, {
      category: category ?? 'Uncategorised',
      peer_count: peers.length,
      median_multiple: med === null ? null : round4(med),
      used_multiple: used,
      peers,
    });
  }
  return { byCategory, globalMedian };
}

/** One protocol's implied value with its full decomposition. */
export function impliedValue(
  p: SnapshotProtocol,
  asOf: string,
  cat: CategoryMultiple,
  globalMedian: number,
): { implied: number; decomp: Decomposition } {
  const age = ageDays(asOf, p.listed_at);
  const growthPct = p.change_7d === null ? null : Math.min(GROWTH_CAP, Math.max(GROWTH_FLOOR, p.change_7d));
  const growthFactor = growthPct === null ? 1 : 1 + (growthPct / 100) * GROWTH_WEIGHT;
  const ageForModel = age ?? UNKNOWN_AGE_DAYS;
  const maturityFactor = MATURITY_FLOOR + (Math.min(Math.max(ageForModel, 0), MATURITY_DAYS) / MATURITY_DAYS) * MATURITY_RANGE;
  const base = p.tvl_usd * cat.used_multiple;
  const implied = Math.max(1, Math.round(base * growthFactor * maturityFactor));
  const pricedAt = (multiple: number): number => Math.max(1, Math.round(p.tvl_usd * multiple * growthFactor * maturityFactor));
  return {
    implied,
    decomp: {
      peer_multiple: round4(cat.used_multiple),
      category_median_multiple: cat.median_multiple,
      global_median_multiple: round4(globalMedian),
      peer_count: cat.peer_count,
      shrink_weight_category: round4(cat.peer_count / (cat.peer_count + SHRINK_K)),
      evidence_grade: cat.peer_count >= 8 ? 'strong' : cat.peer_count >= 3 ? 'moderate' : cat.peer_count >= 1 ? 'thin' : 'market-only',
      base_value_usd: Math.round(base),
      value_at_market_median_usd: pricedAt(globalMedian),
      value_at_category_median_usd: cat.median_multiple === null ? null : pricedAt(cat.median_multiple),
      growth_pct: growthPct === null ? null : round4(growthPct),
      growth_factor: round4(growthFactor),
      maturity_factor: round4(maturityFactor),
      age_days: age,
    },
  };
}

/** A short factual verdict from the row's own figures: lane, size, age without a token, momentum. */
export function verdictFor(p: SnapshotProtocol, lane: 'watchlist' | 'early', age: number | null, rank: number, total: number): string {
  const years = age === null ? null : Math.round((age / 365) * 10) / 10;
  const ageText = years === null ? 'an unrecorded age' : age! < 365 ? `${age} days with no token` : `${years} year${years === 1 ? '' : 's'} with no token`;
  const growth = p.change_7d;
  const momentum = growth === null ? 'unreported 7-day TVL change' : growth >= 5 ? `TVL up ${round4(growth)}% in 7 days` : growth <= -10 ? `TVL down ${round4(-growth)}% in 7 days, so size the position small` : `TVL roughly flat over 7 days (${round4(growth)}%)`;
  const place = rank <= Math.max(10, Math.floor(total / 10)) ? 'Top-decile implied value on this board' : lane === 'watchlist' ? 'On the watchlist' : 'An early find below the watchlist floor';
  return `${place}: $${Math.round(p.tvl_usd / 1_000_000)}M of TVL, ${ageText}, ${momentum}.`;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** A rough per-transaction gas figure for a chain, in dollars, for plan costing. */
function gasFor(chain: string): number {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return 6;
  if (c === 'solana') return 1;
  if (c.includes('arbitrum') || c.includes('optimism') || c === 'base' || c.includes('zksync') || c.includes('linea') || c.includes('scroll')) return 1;
  return 2;
}

/** How long a qualifying position should be held, from the protocol's age. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's core farming action for a given capital, in words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC as collateral to ${name} on ${chain}, then borrow no more than 30% against it so the health factor stays wide`;
  if (c.includes('liquid staking') || c.includes('restak') || c.includes('staking')) return `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and hold the liquid receipt token in the same wallet`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC from Ethereum to ${chain} through ${name}, then make one deposit inside its app so the trip is not the whole record`;
  if (c.includes('dex') || c.includes('liquidity')) return `Provide $${capital} split evenly across both sides of ${name}'s deepest stable pool on ${chain} and keep the LP position open`;
  if (c.includes('derivative') || c.includes('perpetual')) return `Deposit $${capital} of USDC as margin on ${name} and run one small hedged pair of trades a week to build a volume record`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield')) return `Deposit $${capital} into the largest ${name} vault on ${chain} and leave the vault shares untouched in the wallet`;
  if (c.includes('rwa')) return `Mint $${capital} of ${name}'s yield-bearing asset on ${chain} through its own app and hold it to term`;
  if (c.includes('basis')) return `Open the $${capital} basis position ${name} offers on ${chain} (long spot, short the matching perp) and keep both legs funded`;
  if (c.includes('chain')) return `Bridge $${capital} of USDC onto ${name}'s chain, then use two of its native apps so the wallet reads as a real user of the chain`;
  if (c.includes('prediction')) return `Fund $${capital} and hold one position in ${name}'s most liquid market until it settles`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} for the longest term it offers and keep the policy NFT`;
  if (c.includes('payment') || c.includes('card')) return `Order ${name}'s card or payment account, load $${capital} and make three ordinary purchases with it`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} through its own app and keep the position open`;
}

/** The three budget tiers every farm plan is priced at. */
const TIERS: { name: string; capital: number }[] = [
  { name: 'Scout', capital: 50 },
  { name: 'Standard', capital: 250 },
  { name: 'Committed', capital: 1000 },
];

/** One tier of a protocol's farm plan: setup, the core action, weekly activity, hold and exit. */
export function farmTier(p: SnapshotProtocol, age: number | null, tier: { name: string; capital: number }): FarmTier {
  const chain = chainOf(p);
  const gas = gasFor(chain);
  const hold = holdDaysFor(age);
  const weekly = Math.max(1, Math.round(tier.capital / 100));
  const weeklyActions = Math.ceil(hold / 7);
  const gasTotal = gas * (3 + weeklyActions);
  return {
    name: tier.name,
    capital_usd: tier.capital,
    gas_usd: gasTotal,
    total_cash_usd: tier.capital + gasTotal,
    hold_days: hold,
    weekly_actions: weeklyActions,
    steps: [
      {
        action: `Fund a fresh wallet with $${tier.capital} of USDC plus gas money, and keep its seed phrase offline`,
        cost: `about $${gas} of gas to make the first move`,
        time: '10 minutes',
      },
      {
        action: actionFor(p, tier.capital, chain),
        cost: `$${tier.capital} of capital and about $${gas * 2} of gas in and out`,
        time: '20 minutes to set up',
      },
      {
        action: `Repeat one qualifying action every week (a deposit, a swap, a vote or a claim) so the wallet shows a habit, not a drive-by`,
        cost: `about $${gas} of gas a week, $${weekly} of volume a week`,
        time: '10 minutes a week',
      },
      {
        action: `Hold the position at least ${hold} days, across at least four weekly snapshots, before touching the principal`,
        cost: `the $${tier.capital} stays in the position; no extra fee`,
        time: `${hold} days`,
      },
      {
        action: `When a token or points programme is announced, claim only from the link on ${p.name}'s own page and log every transaction hash in a farm log`,
        cost: 'never pay a third party to claim; checking costs nothing',
        time: '15 minutes',
      },
    ],
  };
}

/** A farm step as one string for board.json: action, cost and time inside the gate's 20..600 characters. */
function stepText(step: FarmStep): string {
  let s = `${step.action}. Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Keep the position open and check the protocol's own page weekly.`;
  return s;
}

/** The board: every rankable pre-token protocol, watchlist lane first by value, ranks 1..N. */
export function buildBoard(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { byCategory, globalMedian } = categoryMultiples(snapshot);
  const watch = new Set(snapshot.watchlist);
  const rankable = snapshot.protocols.filter(isRankable);
  const scored = rankable.map((p) => {
    const cat = byCategory.get(p.category) ?? { category: p.category ?? 'Uncategorised', peer_count: 0, median_multiple: null, used_multiple: globalMedian, peers: [] };
    const { implied, decomp } = impliedValue(p, snapshot.as_of, cat, globalMedian);
    return { p, implied, decomp, lane: (watch.has(p.slug) ? 'watchlist' : 'early') as 'watchlist' | 'early', cat };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const total = scored.length;
  const tiersByRow = scored.map((s) => TIERS.map((t) => farmTier(s.p, s.decomp.age_days, t)));
  const board: BoardRow[] = scored.map((s, i) => {
    const standard = tiersByRow[i]![1]!;
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      lane: s.lane,
      age_days: s.decomp.age_days,
      implied_value_usd: s.implied,
      model: s.decomp,
      verdict: verdictFor(s.p, s.lane, s.decomp.age_days, i + 1, total),
      farm_steps: standard.steps.map(stepText),
    };
  });
  const radarRows: RadarRow[] = board.map((row, i) => ({
    ...row,
    tiers: tiersByRow[i]!,
    top_peers: (byCategory.get(row.category)?.peers ?? []).slice(0, 3).map((peer) => ({ ...peer, multiple: round4(peer.multiple) })),
  }));
  const liveAll = snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .sort((a, b) => b.mcap_usd! - a.mcap_usd! || (a.slug < b.slug ? -1 : 1));
  const live: LiveRow[] = liveAll.slice(0, LIVE_ROWS).map((p) => ({
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    mcap_usd: p.mcap_usd!,
    multiple: round4(p.mcap_usd! / p.tvl_usd),
    change_7d: p.change_7d,
  }));
  const categories = [...byCategory.values()]
    .map((c) => ({ category: c.category, peer_count: c.peer_count, median_multiple: c.median_multiple, used_multiple: round4(c.used_multiple), shrink_weight_category: round4(c.peer_count / (c.peer_count + SHRINK_K)) }))
    .sort((a, b) => b.peer_count - a.peer_count || (a.category < b.category ? -1 : 1));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    constants: {
      shrink_k: SHRINK_K,
      growth_weight: GROWTH_WEIGHT,
      growth_floor: GROWTH_FLOOR,
      growth_cap: GROWTH_CAP,
      maturity_floor: MATURITY_FLOOR,
      maturity_range: MATURITY_RANGE,
      maturity_days: MATURITY_DAYS,
      global_median_multiple: round4(globalMedian),
    },
    counts: {
      protocols: snapshot.protocols.length,
      ranked: board.length,
      watchlist: board.filter((r) => r.lane === 'watchlist').length,
      watchlist_total: snapshot.watchlist.length,
      watchlist_covered: snapshot.watchlist.filter((s) => board.some((r) => r.slug === s)).length,
      early: board.filter((r) => r.lane === 'early').length,
      live: liveAll.length,
      live_with_mcap: liveAll.length,
      products: snapshot.protocols.filter(isProductOfTraded).length,
      set_aside: snapshot.protocols.length - board.length - liveAll.length - snapshot.protocols.filter(isProductOfTraded).length,
    },
    categories,
    rows: radarRows,
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** Why a board is not one the gate will take, or null. Mirrors the gate's seven rows for local checks. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
  const slugs = new Set(board.map((r) => r.slug));
  if (slugs.size !== board.length) return 'a slug appears twice on the board';
  const known = new Set(snapshot.protocols.map((p) => p.slug));
  for (const r of board) if (!known.has(r.slug)) return `${r.slug} is not one of the snapshot's protocols`;
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  const byRank = [...board].sort((a, b) => a.rank - b.rank);
  for (let i = 1; i < byRank.length; i++) if (byRank[i]!.implied_value_usd > byRank[i - 1]!.implied_value_usd) return `rank ${i + 1} outranks rank ${i} on implied value`;
  if (board.length >= 2 && byRank[0]!.implied_value_usd === byRank[byRank.length - 1]!.implied_value_usd) return 'every row shares one implied value';
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `${r.slug} has a farm step of ${t.length} characters`;
    }
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (r.slug.length < 1 || r.slug.length > 128 || /\s/.test(r.slug)) return `bad slug ${r.slug}`;
    if (r.name.length === 0) return `${r.slug} has an empty name`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
