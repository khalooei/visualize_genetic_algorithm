/**
 * visualize_genetic_algorithm — interactive GA lab, trilingual (fa / ar / en).
 */

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function mean(xs) {
  if (!xs.length) return 0;
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

let lang = "fa";
let rng = mulberry32(42);
let animTimer = null;
let animating = false;
let history = [];
let currentSnap = null;
let fitnessHistory = { gen: [], best: [], avg: [], worst: [] };
let plotMainInit = false;
let plotFitInit = false;
const problemInstanceCache = {};
const SIDEBAR_RATIO_KEY = "vizga-sidebar-ratio";
const SIDEBAR_VISIBLE_KEY = "vizga-sidebar-visible";
let sidebarRatio = 0.34;

const PROBLEMS = {
  onemax: {
    encoding: "binary",
    maximize: true,
    defaultChromLen: 24,
    refFitness(problem) {
      return problem.chromLen;
    },
    initIndividual(chromLen, r) {
      const genes = [];
      for (let i = 0; i < chromLen; i++) genes.push(r() < 0.5 ? 0 : 1);
      return { genes, fitness: null, phenotype: null };
    },
    evaluate(ind, problem) {
      const f = ind.genes.reduce((s, b) => s + b, 0);
      ind.fitness = f;
      ind.phenotype = { ones: f, bits: ind.genes.join("") };
      return f;
    },
    formulas: {
      fitness: String.raw`f(\mathbf{x}) = \sum_{i=1}^{n} x_i,\quad x_i \in \{0,1\},\quad \max f = n`,
      ga: String.raw`\text{Selection} \rightarrow \text{Crossover (1-point)} \rightarrow \text{Bit-flip mutation}`,
      op: String.raw`\text{OX: cut at } k;\; \text{swap segment between parents}`,
    },
    crossover(p1, p2, r, problem) {
      const n = problem.chromLen;
      const cut = 1 + Math.floor(r() * (n - 1));
      const c1 = p1.genes.slice(0, cut).concat(p2.genes.slice(cut));
      const c2 = p2.genes.slice(0, cut).concat(p1.genes.slice(cut));
      return {
        children: [{ genes: c1 }, { genes: c2 }],
        detail: { type: "one_point", cut, parentGenes: [p1.genes.join(""), p2.genes.join("")] },
      };
    },
    mutate(ind, r, problem, pm) {
      const bits = [];
      const genes = ind.genes.slice();
      for (let i = 0; i < genes.length; i++) {
        if (r() < pm) {
          genes[i] = 1 - genes[i];
          bits.push(i);
        }
      }
      return { genes, detail: { flipped: bits } };
    },
    compare(a, b) {
      return b - a;
    },
    formatFitness(f) {
      return f.toFixed(0);
    },
  },
  sphere: {
    encoding: "binary",
    maximize: false,
    defaultChromLen: 32,
    domain: [-5.12, 5.12],
    refFitness() {
      return 0;
    },
    bitsPerDim: 16,
    initIndividual(chromLen, r) {
      const genes = [];
      for (let i = 0; i < chromLen; i++) genes.push(r() < 0.5 ? 0 : 1);
      return { genes, fitness: null, phenotype: null };
    },
    decode(genes, problem) {
      const bpd = problem.bitsPerDim;
      const lo = problem.domain[0];
      const hi = problem.domain[1];
      const span = hi - lo;
      function dim(bits) {
        let v = 0;
        for (let i = 0; i < bits.length; i++) v = v * 2 + bits[i];
        const t = v / (Math.pow(2, bits.length) - 1);
        return lo + t * span;
      }
      const x = dim(genes.slice(0, bpd));
      const y = dim(genes.slice(bpd, bpd * 2));
      return { x, y };
    },
    evaluate(ind, problem) {
      const { x, y } = PROBLEMS.sphere.decode(ind.genes, problem);
      const f = x * x + y * y;
      ind.fitness = f;
      ind.phenotype = { x, y };
      return f;
    },
    formulas: {
      fitness: String.raw`f(x,y)=x^2+y^2,\quad x,y\in[-5.12,5.12],\quad \min f=0`,
      ga: String.raw`\text{Binary decode} \rightarrow \text{1-point crossover} \rightarrow \text{bit-flip}`,
      op: String.raw`x = x_{\min} + \frac{\sum b_i 2^{k-i}}{2^{L}-1}(x_{\max}-x_{\min})`,
    },
    crossover(p1, p2, r, problem) {
      return PROBLEMS.onemax.crossover(p1, p2, r, problem);
    },
    mutate(ind, r, problem, pm) {
      return PROBLEMS.onemax.mutate(ind, r, problem, pm);
    },
    compare(a, b) {
      return a - b;
    },
    formatFitness(f) {
      return f.toFixed(4);
    },
  },
  knapsack: {
    encoding: "binary",
    maximize: true,
    defaultChromLen: 16,
    refFitness(problem) {
      return problem.items.reduce((s, it) => s + it.value, 0);
    },
    buildItems(n, r) {
      const items = [];
      for (let i = 0; i < n; i++) {
        items.push({
          id: i,
          weight: 1 + Math.floor(r() * 12),
          value: 1 + Math.floor(r() * 20),
        });
      }
      return items;
    },
    initIndividual(chromLen, r) {
      const genes = [];
      for (let i = 0; i < chromLen; i++) genes.push(r() < 0.5 ? 0 : 1);
      return { genes, fitness: null, phenotype: null };
    },
    evaluate(ind, problem) {
      let w = 0;
      let v = 0;
      const picked = [];
      for (let i = 0; i < ind.genes.length; i++) {
        if (ind.genes[i]) {
          w += problem.items[i].weight;
          v += problem.items[i].value;
          picked.push(i);
        }
      }
      const penalty = w > problem.capacity ? (w - problem.capacity) * 50 : 0;
      ind.fitness = v - penalty;
      ind.phenotype = { weight: w, value: v, picked, penalty };
      return ind.fitness;
    },
    formulas: {
      fitness: String.raw`f=\sum_{i:x_i=1} v_i - \lambda\max(0, W-W_{\max})`,
      ga: String.raw`\text{0/1 knapsack};\; \text{penalty if overweight}`,
      op: String.raw`W=\sum_{i:x_i=1} w_i \leq W_{\max}`,
    },
    crossover(p1, p2, r, problem) {
      return PROBLEMS.onemax.crossover(p1, p2, r, problem);
    },
    mutate(ind, r, problem, pm) {
      return PROBLEMS.onemax.mutate(ind, r, problem, pm);
    },
    compare(a, b) {
      return b - a;
    },
    formatFitness(f) {
      return f.toFixed(1);
    },
  },
  tsp: {
    encoding: "permutation",
    maximize: false,
    refFitness() {
      return 0;
    },
    initCities(n, r) {
      const cities = [];
      for (let i = 0; i < n; i++) {
        cities.push({ id: i, x: 0.08 + r() * 0.84, y: 0.08 + r() * 0.84 });
      }
      return cities;
    },
    initIndividual(chromLen, r) {
      const n = chromLen;
      const genes = shuffle([...Array(n).keys()], r);
      return { genes, fitness: null, phenotype: null };
    },
    tourLength(genes, cities) {
      let d = 0;
      for (let i = 0; i < genes.length; i++) {
        const a = cities[genes[i]];
        const b = cities[genes[(i + 1) % genes.length]];
        d += Math.hypot(a.x - b.x, a.y - b.y);
      }
      return d;
    },
    evaluate(ind, problem) {
      const f = PROBLEMS.tsp.tourLength(ind.genes, problem.cities);
      ind.fitness = f;
      ind.phenotype = { length: f };
      return f;
    },
    formulas: {
      fitness: String.raw`f(\pi)=\sum_{i=1}^{n} d(\pi_i,\pi_{i+1}),\quad \pi_{n+1}=\pi_1`,
      ga: String.raw`\text{OX crossover} + \text{swap mutation on permutation}`,
      op: String.raw`\text{OX: fill offspring from parent segments preserving order}`,
    },
    oxCrossover(p1, p2, r) {
      const n = p1.genes.length;
      const a = Math.floor(r() * n);
      const b = Math.floor(r() * n);
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const seg = p1.genes.slice(lo, hi + 1);
      const used = new Set(seg);
      const fill = p2.genes.filter((g) => !used.has(g));
      const child = [];
      let fi = 0;
      for (let i = 0; i < n; i++) {
        if (i >= lo && i <= hi) child.push(seg[i - lo]);
        else child.push(fill[fi++]);
      }
      const child2 = oxMirror(p2, p1, lo, hi);
      return {
        children: [{ genes: child }, { genes: child2 }],
        detail: { type: "ox", lo, hi, seg: seg.join("→") },
      };
    },
    crossover(p1, p2, r) {
      return PROBLEMS.tsp.oxCrossover(p1, p2, r);
    },
    mutate(ind, r, _problem, pm) {
      const genes = ind.genes.slice();
      const swapped = [];
      for (let t = 0; t < genes.length; t++) {
        if (r() < pm) {
          const i = Math.floor(r() * genes.length);
          const j = Math.floor(r() * genes.length);
          if (i !== j) {
            [genes[i], genes[j]] = [genes[j], genes[i]];
            swapped.push([i, j]);
          }
        }
      }
      return { genes, detail: { swapped } };
    },
    compare(a, b) {
      return a - b;
    },
    formatFitness(f) {
      return f.toFixed(4);
    },
  },
};

function oxMirror(pA, pB, lo, hi) {
  const n = pA.genes.length;
  const seg = pA.genes.slice(lo, hi + 1);
  const used = new Set(seg);
  const fill = pB.genes.filter((g) => !used.has(g));
  const child = [];
  let fi = 0;
  for (let i = 0; i < n; i++) {
    if (i >= lo && i <= hi) child.push(seg[i - lo]);
    else child.push(fill[fi++]);
  }
  return child;
}

function problemMeta() {
  const key = document.getElementById("select-problem").value;
  const def = PROBLEMS[key];
  const chromLen =
    key === "tsp"
      ? parseInt(document.getElementById("input-tsp-cities").value, 10) || 12
      : parseInt(document.getElementById("input-chrom-len").value, 10) || def.defaultChromLen;
  const meta = { key, def, chromLen, maximize: def.maximize };
  if (key === "sphere") {
    meta.bitsPerDim = 16;
    meta.domain = def.domain;
    meta.chromLen = meta.bitsPerDim * 2;
    document.getElementById("input-chrom-len").value = meta.chromLen;
    document.getElementById("input-chrom-len").disabled = true;
  } else if (key === "knapsack") {
    const ck = `knapsack-${getSeed()}-${chromLen}`;
    if (!problemInstanceCache[ck]) {
      const r = mulberry32(getSeed() + 77);
      const items = def.buildItems(chromLen, r);
      problemInstanceCache[ck] = {
        items,
        capacity: Math.floor(items.reduce((s, it) => s + it.weight, 0) * 0.45),
      };
    }
    meta.items = problemInstanceCache[ck].items;
    meta.capacity = problemInstanceCache[ck].capacity;
  } else if (key === "tsp") {
    const ck = `tsp-${getSeed()}-${chromLen}`;
    if (!problemInstanceCache[ck]) {
      const r = mulberry32(getSeed() + 311);
      problemInstanceCache[ck] = { cities: def.initCities(chromLen, r) };
    }
    meta.cities = problemInstanceCache[ck].cities;
    document.getElementById("input-chrom-len").disabled = true;
  } else {
    document.getElementById("input-chrom-len").disabled = false;
  }
  return meta;
}

function getSeed() {
  return Math.max(0, parseInt(document.getElementById("input-seed").value, 10) || 0);
}

function getParams() {
  return {
    popSize: clamp(parseInt(document.getElementById("input-pop").value, 10) || 40, 10, 120),
    maxGen: clamp(parseInt(document.getElementById("input-gens").value, 10) || 80, 5, 300),
    pc: parseFloat(document.getElementById("slider-pc").value) || 0.85,
    pm: parseFloat(document.getElementById("slider-pm").value) || 0.08,
    tournament: clamp(parseInt(document.getElementById("input-tournament").value, 10) || 3, 2, 8),
    elite: clamp(parseInt(document.getElementById("input-elite").value, 10) || 2, 0, 10),
  };
}

function evaluatePopulation(pop, problem) {
  pop.forEach((ind) => problem.def.evaluate(ind, problem));
}

function populationStats(pop, problem) {
  const fs = pop.map((i) => i.fitness);
  const cmp = problem.def.compare;
  const sorted = [...pop].sort((a, b) => cmp(a.fitness, b.fitness));
  return {
    best: sorted[0],
    worst: sorted[sorted.length - 1],
    avg: mean(fs),
    sorted: sorted.slice(0, 8),
  };
}

function tournamentSelect(pop, k, problem, r) {
  let best = pop[Math.floor(r() * pop.length)];
  for (let i = 1; i < k; i++) {
    const cand = pop[Math.floor(r() * pop.length)];
    if (problem.def.compare(cand.fitness, best.fitness) < 0) best = cand;
  }
  return best;
}

function cloneInd(ind) {
  return { genes: ind.genes.slice(), fitness: ind.fitness, phenotype: ind.phenotype ? { ...ind.phenotype } : null };
}

function runOneGeneration(state) {
  const { pop, problem, params } = state;
  const opLog = [];
  evaluatePopulation(pop, problem);
  const stats = populationStats(pop, problem);
  const next = [];
  const eliteN = Math.min(params.elite, pop.length);
  const sorted = [...pop].sort((a, b) => problem.def.compare(a.fitness, b.fitness));
  for (let e = 0; e < eliteN; e++) next.push(cloneInd(sorted[e]));

  while (next.length < params.popSize) {
    const p1 = tournamentSelect(pop, params.tournament, problem, rng);
    const p2 = tournamentSelect(pop, params.tournament, problem, rng);
    let c1 = cloneInd(p1);
    let c2 = cloneInd(p2);
    if (rng() < params.pc) {
      const cx = problem.def.crossover(p1, p2, rng, problem);
      c1.genes = cx.children[0].genes.slice();
      c2.genes = cx.children[1].genes.slice();
      opLog.push({ phase: "cross", parents: [p1, p2], children: [c1, c2], detail: cx.detail });
    }
    const m1 = problem.def.mutate(c1, rng, problem, params.pm);
    c1.genes = m1.genes;
    if (m1.detail.flipped?.length || m1.detail.swapped?.length) {
      opLog.push({ phase: "mut", ind: c1, detail: m1.detail });
    }
    problem.def.evaluate(c1, problem);
    next.push(c1);
    if (next.length < params.popSize) {
      const m2 = problem.def.mutate(c2, rng, problem, params.pm);
      c2.genes = m2.genes;
      problem.def.evaluate(c2, problem);
      next.push(c2);
    }
  }

  state.pop = next.slice(0, params.popSize);
  state.generation += 1;
  evaluatePopulation(state.pop, problem);
  const st2 = populationStats(state.pop, problem);
  return { stats: st2, opLog, best: st2.best };
}

function initPopulation() {
  stopAnim();
  const seed = getSeed();
  rng = mulberry32(seed + 17);
  const problem = problemMeta();
  const params = getParams();
  const pop = [];
  for (let i = 0; i < params.popSize; i++) {
    const ind = problem.def.initIndividual(problem.chromLen, rng);
    problem.def.evaluate(ind, problem);
    pop.push(ind);
  }
  history = [];
  fitnessHistory = { gen: [0], best: [], avg: [], worst: [] };
  const st = populationStats(pop, problem);
  fitnessHistory.best.push(st.best.fitness);
  fitnessHistory.avg.push(st.avg);
  fitnessHistory.worst.push(st.worst.fitness);
  currentSnap = { generation: 0, pop, problem, params, stats: st, opLog: [], phase: "init" };
  history.push(currentSnap);
  updateUI(currentSnap);
  setStatus(I18N[lang].status_init);
  setPhase("init");
}

function stepGeneration() {
  if (!currentSnap) {
    initPopulation();
    return false;
  }
  const params = getParams();
  if (currentSnap.generation >= params.maxGen) {
    setStatus(I18N[lang].status_max_gen);
    return false;
  }
  const state = {
    pop: currentSnap.pop.map(cloneInd),
    problem: currentSnap.problem,
    params,
    generation: currentSnap.generation,
  };
  setPhase("eval");
  const result = runOneGeneration(state);
  setPhase("replace");
  const st = result.stats;
  fitnessHistory.gen.push(state.generation);
  fitnessHistory.best.push(st.best.fitness);
  fitnessHistory.avg.push(st.avg);
  fitnessHistory.worst.push(st.worst.fitness);
  currentSnap = {
    generation: state.generation,
    pop: state.pop,
    problem: state.problem,
    params,
    stats: st,
    opLog: result.opLog,
    phase: "replace",
    lastOp: result.opLog[0] || null,
  };
  history.push(currentSnap);
  updateUI(currentSnap);
  setStatus(I18N[lang].status_step.replace("{g}", String(state.generation)));
  return true;
}

function runAllGenerations() {
  initPopulation();
  const maxG = getParams().maxGen;
  let g = 0;
  while (g < maxG) {
    if (!stepGeneration()) break;
    g++;
  }
  setStatus(I18N[lang].status_done);
}

function setPhase(phase) {
  document.querySelectorAll(".phase-chip").forEach((el) => {
    el.classList.toggle("active", el.getAttribute("data-phase") === phase);
  });
}

function setStatus(msg) {
  document.getElementById("status-line").textContent = msg;
}

const I18N = {
  fa: {
    title: "شبیه‌ساز تعاملی الگوریتم ژنتیک",
    subtitle: "از OneMax تا TSP — مراحل، پارامترها و فرمول‌ها با انیمیشن گام‌به‌گام",
    intro_title: "ایدهٔ آموزشی",
    intro_p1:
      "الگوریتم ژنتیک (GA) جمعیتی از راه‌حل‌های کدگذاری‌شده را تکراراً بهبود می‌دهد: انتخاب والدین برازنده، تقاطع برای ترکیب ژن‌ها، جهش برای اکتشاف، و نخبه‌گذاری برای حفظ بهترین‌ها. این شبیه‌ساز هر نسل را با نمودار برازندگی، نمای مسئله و جزئیات عملگر در سایدبار نشان می‌دهد.",
    bullet_pop: "جمعیت: مجموعه‌ای از کروموزوم‌ها (بیت‌رشته، ۰/۱ کوله‌پشتی، یا جایگشت TSP).",
    bullet_select: "انتخاب تورنمنتی: چند فرد تصادفی؛ برندهٔ برازنده‌تر والد می‌شود.",
    bullet_cross: "تقاطع: یک‌نقطه‌ای (باینری) یا OX (جایگشت) — ترکیب اطلاعات والدین.",
    bullet_mut: "جهش: معکوس بیت یا جابه‌جایی شهر — احتمال pₘ کنترل اکتشاف را.",
    repro_note: "بذره را عوض کنید تا شهرها، اقلام کوله‌پشتی و جمعیت اولیه تکرارپذیر شوند.",
    controls_title: "کنترل‌ها",
    label_problem: "مسئله",
    problem_onemax: "OneMax (ساده — بیشینه‌سازی بیت)",
    problem_sphere: "کره ۲بعدی (متوسط — کمینه‌سازی)",
    problem_knapsack: "کوله‌پشتی ۰/۱ (متوسط)",
    problem_tsp: "فروشندهٔ دوره‌گرد TSP (سخت)",
    label_seed: "بذرهٔ تصادفی",
    label_pop: "اندازهٔ جمعیت",
    label_gens: "حداکثر نسل",
    label_pc: "احتمال تقاطع",
    label_pm: "احتمال جهش",
    label_tournament: "اندازهٔ تورنمنت",
    label_elite: "نخبه‌گذاری",
    label_chrom_len: "طول کروموزوم (بیت)",
    label_tsp_cities: "تعداد شهرها",
    label_anim_delay: "تأخیر انیمیشن، میلی‌ثانیه",
    btn_init: "ایجاد جمعیت اولیه",
    btn_step: "یک نسل جلو",
    btn_play: "پخش خودکار",
    btn_run_all: "اجرای کامل",
    btn_stop: "توقف",
    btn_reset: "بازنشانی",
    metric_best: "بهترین برازندگی",
    metric_avg: "میانگین جمعیت",
    metric_gen: "نسل فعلی",
    metric_ref: "مرجع بهینه (نظری)",
    phase_init: "۱. مقداردهی",
    phase_eval: "۲. ارزیابی",
    phase_select: "۳. انتخاب",
    phase_cross: "۴. تقاطع",
    phase_mut: "۵. جهش",
    phase_replace: "۶. جایگزینی",
    viz_title: "نمای مسئله و جمعیت",
    viz_hint: "چپ: مسئله و بهترین فرد؛ راست: روند بهترین/میانگین/بدترین برازندگی در نسل‌ها.",
    sidebar_title: "جزئیات نسل و ریاضی",
    sidebar_gen_label: "نسل:",
    step_title: "آخرین عملیات",
    formula_title: "تابع برازندگی",
    formula_ga_title: "مراحل الگوریتم",
    formula_op_title: "عملگر فعلی",
    stats_title: "برترین افراد جمعیت",
    th_rank: "رتبه",
    th_fitness: "برازندگی",
    th_genome: "کروموزوم",
    status_init: "جمعیت اولیه ساخته شد.",
    status_step: "نسل {g} تکمیل شد.",
    status_done: "اجرا به پایان رسید.",
    status_max_gen: "به حداکثر نسل رسیدید.",
    status_anim: "پخش خودکار…",
    status_stopped: "متوقف شد.",
    theme_dark: "شب",
    theme_light: "روز",
    footer: "تهیه‌شده توسط محمد خالوئی · khalooei@aut.ac.ir · mohammad.khalooei@sharif.edu",
    step_none: "هنوز نسلی اجرا نشده — «یک نسل جلو» را بزنید.",
    step_cross: "تقاطع بین دو والد انتخاب‌شده؛ فرزندان جایگزین بخشی از جمعیت می‌شوند.",
    step_mut: "جهش روی فرزند اعمال شد.",
    op_cut: "نقطهٔ برش تقاطع: موقعیت",
    op_flipped: "بیت‌های معکوس‌شده در اندیس",
    op_ox: "بازهٔ OX از",
    op_swap: "جابه‌جایی شهرها",
    rank: "رتبه",
    btn_sidebar_hide: "پنهان‌کردن جزئیات",
    btn_sidebar_show: "نمایش جزئیات",
    btn_sidebar_short_hide: "جزئیات",
    btn_sidebar_short_show: "جزئیات",
    btn_init_short: "جمعیت اولیه",
    btn_step_short: "یک نسل",
    btn_play_short: "پخش",
    btn_run_all_short: "اجرای کامل",
    sidebar_gutter_help: "نوار باریک را بکشید تا عرض پنل جزئیات و ریاضی را تنظیم کنید.",
  },
  en: {
    title: "Interactive Genetic Algorithm Simulator",
    subtitle: "OneMax to TSP — parameters, stages, formulas, step-by-step animation",
    intro_title: "Teaching idea",
    intro_p1:
      "A genetic algorithm (GA) iteratively improves a population of encoded solutions: fitness-based parent selection, crossover to recombine genes, mutation for exploration, and elitism to preserve the best. This lab shows each generation with fitness curves, problem views, and operator details in the sidebar.",
    bullet_pop: "Population: chromosomes (bitstrings, 0/1 knapsack, or TSP permutations).",
    bullet_select: "Tournament selection: random subset; the fitter individual becomes a parent.",
    bullet_cross: "Crossover: one-point (binary) or OX (permutation) — recombines parent material.",
    bullet_mut: "Mutation: bit flip or city swap — probability pₘ controls exploration.",
    repro_note: "Change the seed to reproduce cities, knapsack items, and initial populations.",
    controls_title: "Controls",
    label_problem: "Problem",
    problem_onemax: "OneMax (easy — maximize bits)",
    problem_sphere: "2D Sphere (medium — minimize)",
    problem_knapsack: "0/1 Knapsack (medium)",
    problem_tsp: "TSP (hard)",
    label_seed: "Random seed",
    label_pop: "Population size",
    label_gens: "Max generations",
    label_pc: "Crossover probability",
    label_pm: "Mutation probability",
    label_tournament: "Tournament size",
    label_elite: "Elitism count",
    label_chrom_len: "Chromosome length (bits)",
    label_tsp_cities: "Number of cities",
    label_anim_delay: "Animation delay (ms)",
    btn_init: "Create initial population",
    btn_step: "Advance one generation",
    btn_play: "Auto play",
    btn_run_all: "Run to completion",
    btn_stop: "Stop",
    btn_reset: "Reset",
    metric_best: "Best fitness",
    metric_avg: "Population mean",
    metric_gen: "Current generation",
    metric_ref: "Theoretical optimum",
    phase_init: "1. Init",
    phase_eval: "2. Evaluate",
    phase_select: "3. Select",
    phase_cross: "4. Crossover",
    phase_mut: "5. Mutate",
    phase_replace: "6. Replace",
    viz_title: "Problem & population view",
    viz_hint: "Left: problem + best individual; right: best / mean / worst fitness over generations.",
    sidebar_title: "Generation details & math",
    sidebar_gen_label: "Generation:",
    step_title: "Latest operation",
    formula_title: "Fitness function",
    formula_ga_title: "GA steps",
    formula_op_title: "Current operator",
    stats_title: "Top individuals",
    th_rank: "Rank",
    th_fitness: "Fitness",
    th_genome: "Chromosome",
    status_init: "Initial population created.",
    status_step: "Generation {g} complete.",
    status_done: "Run finished.",
    status_max_gen: "Maximum generations reached.",
    status_anim: "Auto playing…",
    status_stopped: "Stopped.",
    theme_dark: "Dark",
    theme_light: "Light",
    footer: "By Mohammad Khalooei · khalooei@aut.ac.ir · mohammad.khalooei@sharif.edu",
    step_none: "No generation yet — click “Advance one generation”.",
    step_cross: "Crossover between two selected parents; offspring replace part of the population.",
    step_mut: "Mutation applied to offspring.",
    op_cut: "Crossover cut at index",
    op_flipped: "Flipped bit indices",
    op_ox: "OX segment from",
    op_swap: "Swapped city indices",
    rank: "Rank",
    btn_sidebar_hide: "Hide details panel",
    btn_sidebar_show: "Show details panel",
    btn_sidebar_short_hide: "Details",
    btn_sidebar_short_show: "Details",
    btn_init_short: "Init pop.",
    btn_step_short: "+1 gen",
    btn_play_short: "Play",
    btn_run_all_short: "Run all",
    sidebar_gutter_help: "Drag the narrow bar to resize the generation details and math panel.",
  },
  ar: {
    title: "محاكي الخوارزمية الجينية التفاعلي",
    subtitle: "من OneMax إلى TSP — المعاملات والمراحل والصيغ مع رسوم متحركة",
    intro_title: "فكرة تعليمية",
    intro_p1:
      "الخوارزمية الجينية (GA) تحسّن تكرارياً مجموعة حلول مُرمّزة: اختيار الآباء حسب اللياقة، التهجين لدمج الجينات، الطفرة للاستكشاف، والنخبوية لحفظ الأفضل. يعرض هذا المختبر كل جيل بمنحنى اللياقة وعرض المسألة وتفاصيل المشغّل في الشريط الجانبي.",
    bullet_pop: "المجتمع: كروموسومات (سلاسل ثنائية، حقيبة 0/1، أو تبديل TSP).",
    bullet_select: "اختيار البطولة: عيّنة عشوائية؛ الأنسب يصبح أباً.",
    bullet_cross: "التهجين: نقطة واحدة (ثنائي) أو OX (تبديل) — دمج معلومات الأبوين.",
    bullet_mut: "الطفرة: قلب بت أو تبديل مدينة — الاحتمال pₘ يتحكم بالاستكشاف.",
    repro_note: "غيّر البذرة لإعادة إنتاج المدن والعناصر والمجتمع الأولي.",
    controls_title: "عناصر التحكم",
    label_problem: "المسألة",
    problem_onemax: "OneMax (سهل — تعظيم البتات)",
    problem_sphere: "كرة ثنائية الأبعاد (متوسط — تصغير)",
    problem_knapsack: "حقيبة 0/1 (متوسط)",
    problem_tsp: "TSP (صعب)",
    label_seed: "البذرة العشوائية",
    label_pop: "حجم المجتمع",
    label_gens: "الحد الأقصى للأجيال",
    label_pc: "احتمال التهجين",
    label_pm: "احتمال الطفرة",
    label_tournament: "حجم البطولة",
    label_elite: "عدد النخبة",
    label_chrom_len: "طول الكروموسوم",
    label_tsp_cities: "عدد المدن",
    label_anim_delay: "تأخير الرسوم (مللي ثانية)",
    btn_init: "إنشاء مجتمع أولي",
    btn_step: "جيل واحد للأمام",
    btn_play: "تشغيل تلقائي",
    btn_run_all: "تشغيل كامل",
    btn_stop: "إيقاف",
    btn_reset: "إعادة ضبط",
    metric_best: "أفضل لياقة",
    metric_avg: "متوسط المجتمع",
    metric_gen: "الجيل الحالي",
    metric_ref: "المرجع النظري",
    phase_init: "١. تهيئة",
    phase_eval: "٢. تقييم",
    phase_select: "٣. اختيار",
    phase_cross: "٤. تهجين",
    phase_mut: "٥. طفرة",
    phase_replace: "٦. استبدال",
    viz_title: "عرض المسألة والمجتمع",
    viz_hint: "يسار: المسألة والأفضل؛ يمين: أفضل/متوسط/أسوأ لياقة عبر الأجيال.",
    sidebar_title: "تفاصيل الجيل والرياضيات",
    sidebar_gen_label: "الجيل:",
    step_title: "آخر عملية",
    formula_title: "دالة اللياقة",
    formula_ga_title: "خطوات GA",
    formula_op_title: "المشغّل الحالي",
    stats_title: "أفضل الأفراد",
    th_rank: "الرتبة",
    th_fitness: "اللياقة",
    th_genome: "الكروموسوم",
    status_init: "تم إنشاء المجتمع الأولي.",
    status_step: "اكتمل الجيل {g}.",
    status_done: "انتهى التشغيل.",
    status_max_gen: "وصلت للحد الأقصى من الأجيال.",
    status_anim: "تشغيل تلقائي…",
    status_stopped: "توقف.",
    theme_dark: "ليلي",
    theme_light: "نهاري",
    footer: "إعداد محمد خلوئي · khalooei@aut.ac.ir · mohammad.khalooei@sharif.edu",
    step_none: "لم يُنفَّذ جيل بعد — اضغط «جيل واحد للأمام».",
    step_cross: "تهجين بين أبوين مختارين؛ يحلّ الذرية محل جزء من المجتمع.",
    step_mut: "طُبِّقت طفرة على الذرية.",
    op_cut: "نقطة القطع عند الفهرس",
    op_flipped: "فهارس البتات المقلوبة",
    op_ox: "قطعة OX من",
    op_swap: "تبديل مدن",
    rank: "رتبة",
    btn_sidebar_hide: "إخفاء لوحة التفاصيل",
    btn_sidebar_show: "إظهار لوحة التفاصيل",
    btn_sidebar_short_hide: "تفاصيل",
    btn_sidebar_short_show: "تفاصيل",
    btn_init_short: "مجتمع أولي",
    btn_step_short: "جيل +١",
    btn_play_short: "تشغيل",
    btn_run_all_short: "كامل",
    sidebar_gutter_help: "اسحب الشريط الضيق لتغيير عرض لوحة التفاصيل والرياضيات.",
  },
};

function applyI18n() {
  const dict = I18N[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" || lang === "ar" ? "rtl" : "ltr";
  const dockShortKeys = {
    init: "btn_init_short",
    step: "btn_step_short",
    play: "btn_play_short",
    "run-all": "btn_run_all_short",
  };
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key] === undefined) return;
    const inDock = el.closest("#action-dock");
    const action = el.getAttribute("data-action");
    const dockKey = inDock && action ? dockShortKeys[action] : null;
    if (dockKey && dict[dockKey] !== undefined) {
      el.textContent = dict[dockKey];
      el.title = dict[key];
    } else {
      el.textContent = dict[key];
    }
  });
  document.querySelectorAll("select option[data-i18n-opt]").forEach((opt) => {
    const key = opt.getAttribute("data-i18n-opt");
    if (dict[key] !== undefined) opt.textContent = dict[key];
  });
  document.getElementById("lang-fa").classList.toggle("active", lang === "fa");
  document.getElementById("lang-ar").classList.toggle("active", lang === "ar");
  document.getElementById("lang-en").classList.toggle("active", lang === "en");
  updateSidebarToggleLabels();
  renderFormulas(problemMeta());
  if (currentSnap) updateSidebar(currentSnap);
}

function resizePlots() {
  if (plotMainInit) Plotly.Plots.resize(document.getElementById("plot-main"));
  if (plotFitInit) Plotly.Plots.resize(document.getElementById("plot-fitness"));
}

function applySidebarLayout() {
  const layout = document.getElementById("layout-ga");
  if (!layout) return;
  if (layout.classList.contains("sidebar-collapsed")) {
    layout.style.gridTemplateColumns = "minmax(0, 1fr)";
    return;
  }
  if (window.matchMedia("(max-width: 1100px)").matches) {
    layout.style.gridTemplateColumns = "minmax(0, 1fr)";
    return;
  }
  const r = clamp(sidebarRatio, 0.22, 0.52);
  layout.style.gridTemplateColumns = `minmax(0, ${1 - r}fr) var(--gutter-w) minmax(260px, ${r}fr)`;
}

function isSidebarVisible() {
  return !document.getElementById("layout-ga").classList.contains("sidebar-collapsed");
}

function updateSidebarToggleLabels() {
  const dict = I18N[lang];
  const visible = isSidebarVisible();
  const labelLong = visible ? dict.btn_sidebar_hide : dict.btn_sidebar_show;
  const labelShort = visible ? dict.btn_sidebar_short_hide : dict.btn_sidebar_short_show;
  const toggle = document.getElementById("btn-toggle-sidebar");
  const labelEl = toggle?.querySelector(".dock-label");
  if (labelEl) labelEl.textContent = labelShort;
  if (toggle) toggle.title = labelLong;
  const closeBtn = document.getElementById("btn-sidebar-close");
  if (closeBtn) closeBtn.setAttribute("aria-label", dict.btn_sidebar_hide);
}

function setSidebarVisible(visible) {
  const layout = document.getElementById("layout-ga");
  const toggle = document.getElementById("btn-toggle-sidebar");
  const gutter = document.getElementById("sidebar-gutter");
  layout.classList.toggle("sidebar-collapsed", !visible);
  if (toggle) toggle.setAttribute("aria-pressed", visible ? "true" : "false");
  if (gutter) gutter.hidden = !visible;
  applySidebarLayout();
  updateSidebarToggleLabels();
  resizePlots();
  try {
    localStorage.setItem(SIDEBAR_VISIBLE_KEY, visible ? "1" : "0");
  } catch (_) {}
}

function toggleSidebar() {
  setSidebarVisible(!isSidebarVisible());
}

function initSidebarGutter() {
  const gutter = document.getElementById("sidebar-gutter");
  const layout = document.getElementById("layout-ga");
  if (!gutter || !layout) return;

  let capPid = null;

  const onPointerMove = (ev) => {
    const rect = layout.getBoundingClientRect();
    const total = rect.width - 12;
    if (total <= 0) return;
    const x = ev.clientX - rect.left;
    sidebarRatio = clamp(1 - x / total, 0.22, 0.52);
    applySidebarLayout();
    resizePlots();
  };

  const endDrag = () => {
    layout.classList.remove("is-resizing");
    if (capPid != null) {
      try {
        gutter.releasePointerCapture(capPid);
      } catch (_) {}
      capPid = null;
    }
    gutter.removeEventListener("pointermove", onPointerMove);
    gutter.removeEventListener("pointerup", endDrag);
    gutter.removeEventListener("pointercancel", endDrag);
    try {
      localStorage.setItem(SIDEBAR_RATIO_KEY, String(sidebarRatio));
    } catch (_) {}
  };

  gutter.addEventListener("pointerdown", (e) => {
    if (!isSidebarVisible() || window.matchMedia("(max-width: 1100px)").matches) return;
    e.preventDefault();
    layout.classList.add("is-resizing");
    capPid = e.pointerId;
    gutter.setPointerCapture(capPid);
    gutter.addEventListener("pointermove", onPointerMove);
    gutter.addEventListener("pointerup", endDrag);
    gutter.addEventListener("pointercancel", endDrag);
  });

  gutter.addEventListener("keydown", (e) => {
    if (!isSidebarVisible()) return;
    let delta = 0;
    if (e.key === "ArrowLeft") delta = 0.02;
    if (e.key === "ArrowRight") delta = -0.02;
    if (!delta) return;
    e.preventDefault();
    sidebarRatio = clamp(sidebarRatio + delta, 0.22, 0.52);
    applySidebarLayout();
    resizePlots();
  });
}

function initSidebarPrefs() {
  try {
    const r = parseFloat(localStorage.getItem(SIDEBAR_RATIO_KEY));
    if (!Number.isNaN(r)) sidebarRatio = clamp(r, 0.22, 0.52);
    const vis = localStorage.getItem(SIDEBAR_VISIBLE_KEY);
    if (vis === "0") setSidebarVisible(false);
    else setSidebarVisible(true);
  } catch (_) {
    applySidebarLayout();
  }
}

function getChartTheme() {
  const light = document.documentElement.getAttribute("data-theme") === "light";
  const fg = light ? "#0f172a" : "#e8edf4";
  const grid = light ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.08)";
  return {
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
    font: { color: fg, family: "DM Sans, Vazirmatn, Noto Sans Arabic, sans-serif", size: 11 },
    xaxis: { gridcolor: grid, zerolinecolor: grid },
    yaxis: { gridcolor: grid, zerolinecolor: grid },
    margin: { l: 48, r: 24, t: 36, b: 44 },
  };
}

function renderFormulas(problem) {
  const fEl = document.getElementById("formula-fitness");
  const gEl = document.getElementById("formula-ga");
  const oEl = document.getElementById("formula-op");
  if (!problem?.def?.formulas || !fEl || !gEl || !oEl) return;
  const entries = [
    [fEl, problem.def.formulas.fitness],
    [gEl, problem.def.formulas.ga],
    [oEl, problem.def.formulas.op],
  ];
  entries.forEach(([el, tex]) => {
    el.innerHTML = "";
    el.classList.remove("formula-rendered");
    if (typeof katex !== "undefined" && katex.render) {
      try {
        katex.render(tex, el, { throwOnError: false, displayMode: false });
        el.classList.add("formula-rendered");
        return;
      } catch (_) {}
    }
    el.textContent = tex;
  });
}

function formatGenome(ind, problem) {
  const key = problem.key;
  if (key === "tsp") return ind.genes.map((g) => g + 1).join("→");
  if (key === "sphere") {
    const p = ind.phenotype;
    return p ? `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})` : ind.genes.join("");
  }
  if (key === "knapsack") {
    const p = ind.phenotype;
    return p ? `w=${p.weight} v=${p.value}` : ind.genes.join("");
  }
  const s = ind.genes.join("");
  return s.length > 28 ? s.slice(0, 28) + "…" : s;
}

function updateSidebar(snap) {
  const dict = I18N[lang];
  const problem = snap.problem;
  document.getElementById("sidebar-gen-num").textContent = String(snap.generation);
  const st = snap.stats;
  const def = problem.def;
  document.getElementById("metric-best").textContent = def.formatFitness(st.best.fitness);
  document.getElementById("metric-avg").textContent = def.formatFitness(st.avg);
  document.getElementById("metric-gen").textContent = String(snap.generation);
  const ref = def.refFitness(problem);
  document.getElementById("metric-ref").textContent = def.formatFitness(ref);

  const stepDesc = document.getElementById("step-desc");
  const stepDetail = document.getElementById("step-detail");
  const op = snap.lastOp || snap.opLog?.[0];
  if (!op) {
    stepDesc.textContent = dict.step_none;
    stepDetail.innerHTML = "";
  } else if (op.phase === "cross") {
    stepDesc.textContent = dict.step_cross;
    let html = "";
    if (op.detail?.cut !== undefined) html += `<p>${dict.op_cut} <code>${op.detail.cut}</code></p>`;
    if (op.detail?.lo !== undefined) html += `<p>${dict.op_ox} <code>${op.detail.lo}…${op.detail.hi}</code></p>`;
    stepDetail.innerHTML = html;
  } else if (op.phase === "mut") {
    stepDesc.textContent = dict.step_mut;
    if (op.detail?.flipped?.length)
      stepDetail.innerHTML = `<p>${dict.op_flipped}: <code>${op.detail.flipped.join(", ")}</code></p>`;
    else if (op.detail?.swapped?.length)
      stepDetail.innerHTML = `<p>${dict.op_swap}: <code>${JSON.stringify(op.detail.swapped)}</code></p>`;
    else stepDetail.innerHTML = "";
  }

  const tbody = document.getElementById("stats-tbody");
  tbody.innerHTML = "";
  st.sorted.forEach((ind, i) => {
    const tr = document.createElement("tr");
    if (i === 0) tr.className = "row-best";
    const genomeFull = formatGenome(ind, problem);
    const genomeShort = genomeFull.length > 36 ? genomeFull.slice(0, 36) + "…" : genomeFull;
    const tdRank = document.createElement("td");
    tdRank.textContent = String(i + 1);
    const tdFit = document.createElement("td");
    tdFit.textContent = def.formatFitness(ind.fitness);
    const tdGenome = document.createElement("td");
    tdGenome.className = "mono";
    tdGenome.textContent = genomeShort;
    tdGenome.title = genomeFull;
    tr.append(tdRank, tdFit, tdGenome);
    tbody.appendChild(tr);
  });
}

function updateUI(snap) {
  updateSidebar(snap);
  renderMainPlot(snap);
  renderFitnessPlot();
  renderBitPopulation(snap);
  document.getElementById("phase-strip").hidden = false;
}

function renderBitPopulation(snap) {
  const el = document.getElementById("bit-population");
  const key = snap.problem.key;
  if (key !== "onemax" && key !== "knapsack") {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const pop = snap.pop.slice(0, Math.min(20, snap.pop.length));
  const best = snap.stats.best;
  let html = '<div class="bit-grid">';
  pop.forEach((ind, row) => {
    const isBest = ind === best;
    html += `<div class="bit-row${isBest ? " bit-row-best" : ""}">`;
    ind.genes.forEach((b) => {
      html += `<span class="bit-cell bit-${b}"></span>`;
    });
    html += `<span class="bit-fit">${snap.problem.def.formatFitness(ind.fitness)}</span></div>`;
  });
  html += "</div>";
  el.innerHTML = html;
}

function renderFitnessPlot() {
  const theme = getChartTheme();
  const isMax = currentSnap?.problem?.maximize;
  const traces = [
    {
      x: fitnessHistory.gen,
      y: fitnessHistory.best,
      name: lang === "fa" ? "بهترین" : lang === "ar" ? "أفضل" : "Best",
      mode: "lines+markers",
      line: { color: "#5eead4", width: 2.5 },
      marker: { size: 5 },
    },
    {
      x: fitnessHistory.gen,
      y: fitnessHistory.avg,
      name: lang === "fa" ? "میانگین" : lang === "ar" ? "متوسط" : "Mean",
      mode: "lines",
      line: { color: "#c084fc", width: 2, dash: "dot" },
    },
    {
      x: fitnessHistory.gen,
      y: fitnessHistory.worst,
      name: lang === "fa" ? "بدترین" : lang === "ar" ? "أسوأ" : "Worst",
      mode: "lines",
      line: { color: "#f87171", width: 1.5, dash: "dash" },
    },
  ];
  const layout = {
    ...theme,
    title: { text: lang === "fa" ? "روند برازندگی" : lang === "ar" ? "منحنى اللياقة" : "Fitness over generations", font: { size: 13 } },
    showlegend: true,
    legend: { orientation: "h", y: 1.12 },
    xaxis: { ...theme.xaxis, title: lang === "fa" ? "نسل" : lang === "ar" ? "جيل" : "Generation" },
    yaxis: {
      ...theme.yaxis,
      title: lang === "fa" ? "برازندگی" : lang === "ar" ? "لياقة" : "Fitness",
      autorange: isMax ? true : "reversed",
    },
    height: 280,
  };
  const el = document.getElementById("plot-fitness");
  if (!plotFitInit) {
    Plotly.newPlot(el, traces, layout, { responsive: true, displayModeBar: false });
    plotFitInit = true;
  } else {
    Plotly.react(el, traces, layout);
  }
}

function renderMainPlot(snap) {
  const problem = snap.problem;
  const best = snap.stats.best;
  const key = problem.key;
  const theme = getChartTheme();
  let traces = [];
  let layout = { ...theme, height: 380, showlegend: true };

  if (key === "onemax") {
    const xs = snap.pop.map((_, i) => i);
    const ys = snap.pop.map((ind) => ind.fitness);
    const colors = snap.pop.map((ind) => (ind === best ? "#5eead4" : "rgba(148,163,184,0.55)"));
    traces = [
      {
        type: "bar",
        x: xs,
        y: ys,
        marker: { color: colors },
        name: "Population",
      },
    ];
    layout.title = { text: "OneMax — fitness per individual" };
    layout.xaxis.title = "Individual index";
    layout.yaxis.title = "Fitness (count of 1s)";
    layout.yaxis.range = [0, problem.chromLen + 1];
  } else if (key === "sphere") {
    const gridN = 40;
    const lo = problem.domain[0];
    const hi = problem.domain[1];
    const xs = [];
    const ys = [];
    const z = [];
    for (let i = 0; i < gridN; i++) {
      const x = lo + ((hi - lo) * i) / (gridN - 1);
      xs.push(x);
    }
    for (let j = 0; j < gridN; j++) {
      const y = lo + ((hi - lo) * j) / (gridN - 1);
      ys.push(y);
    }
    for (let j = 0; j < gridN; j++) {
      const row = [];
      const y = ys[j];
      for (let i = 0; i < gridN; i++) row.push(xs[i] * xs[i] + y * y);
      z.push(row);
    }
    traces.push({
      type: "contour",
      x: xs,
      y: ys,
      z,
      colorscale: "Tealgrn",
      showscale: false,
      contours: { coloring: "heatmap" },
      name: "f(x,y)",
    });
    const px = snap.pop.map((ind) => ind.phenotype.x);
    const py = snap.pop.map((ind) => ind.phenotype.y);
    const pc = snap.pop.map((ind) => (ind === best ? "#5eead4" : "rgba(196,132,252,0.45)"));
    traces.push({
      type: "scatter",
      mode: "markers",
      x: px,
      y: py,
      marker: { size: snap.pop.map((ind) => (ind === best ? 14 : 7)), color: pc, line: { width: 1, color: "#fff" } },
      name: "Population",
    });
    traces.push({
      type: "scatter",
      mode: "markers",
      x: [0],
      y: [0],
      marker: { size: 12, color: "#fbbf24", symbol: "star" },
      name: "Global min",
    });
    layout.title = { text: "Sphere — population in (x,y)" };
    layout.xaxis.title = "x";
    layout.yaxis.title = "y";
    layout.yaxis.scaleanchor = "x";
  } else if (key === "knapsack") {
    const items = problem.items;
    const picked = best.phenotype?.picked || [];
    traces = [
      {
        type: "bar",
        x: items.map((it) => `i${it.id}`),
        y: items.map((it) => it.value),
        name: "Value",
        marker: { color: items.map((it, i) => (picked.includes(i) ? "#5eead4" : "#475569")) },
      },
      {
        type: "bar",
        x: items.map((it) => `i${it.id}`),
        y: items.map((it) => it.weight),
        name: "Weight",
        marker: { color: "rgba(248,113,113,0.5)" },
        yaxis: "y2",
      },
    ];
    layout.title = { text: `Knapsack — capacity ${problem.capacity}` };
    layout.yaxis2 = { overlaying: "y", side: "right", showgrid: false };
    layout.barmode = "group";
  } else if (key === "tsp") {
    const cities = problem.cities;
    const cx = cities.map((c) => c.x);
    const cy = cities.map((c) => c.y);
    traces.push({
      type: "scatter",
      mode: "markers+text",
      x: cx,
      y: cy,
      text: cities.map((c) => String(c.id + 1)),
      textposition: "top center",
      marker: { size: 12, color: "#fbbf24" },
      name: "Cities",
    });
    const sample = snap.pop.slice(0, Math.min(6, snap.pop.length));
    sample.forEach((ind, idx) => {
      if (ind === best) return;
      const route = ind.genes.map((g) => cities[g]);
      route.push(route[0]);
      traces.push({
        type: "scatter",
        mode: "lines",
        x: route.map((c) => c.x),
        y: route.map((c) => c.y),
        line: { color: "rgba(148,163,184,0.25)", width: 1 },
        showlegend: false,
        hoverinfo: "skip",
      });
    });
    const br = best.genes.map((g) => cities[g]);
    br.push(br[0]);
    traces.push({
      type: "scatter",
      mode: "lines+markers",
      x: br.map((c) => c.x),
      y: br.map((c) => c.y),
      line: { color: "#5eead4", width: 3 },
      marker: { size: 6, color: "#5eead4" },
      name: "Best tour",
    });
    layout.title = { text: `TSP — ${cities.length} cities` };
    layout.xaxis = { ...layout.xaxis, range: [0, 1], showgrid: false };
    layout.yaxis = { ...layout.yaxis, range: [0, 1], scaleanchor: "x", showgrid: false };
  }

  const el = document.getElementById("plot-main");
  if (!plotMainInit) {
    Plotly.newPlot(el, traces, layout, { responsive: true, displayModeBar: true });
    plotMainInit = true;
  } else {
    Plotly.react(el, traces, layout);
  }
}

function syncProblemFields() {
  const key = document.getElementById("select-problem").value;
  document.getElementById("field-chrom-len").style.display = key === "tsp" ? "none" : "";
  document.getElementById("field-tsp-cities").style.display = key === "tsp" ? "" : "none";
  if (key === "sphere") {
    document.getElementById("input-chrom-len").value = 32;
    document.getElementById("input-chrom-len").disabled = true;
  } else if (key === "tsp") {
    document.getElementById("input-chrom-len").disabled = true;
  } else {
    document.getElementById("input-chrom-len").disabled = false;
    const def = PROBLEMS[key];
    if (key === "onemax") document.getElementById("input-chrom-len").value = def.defaultChromLen;
    if (key === "knapsack") document.getElementById("input-chrom-len").value = def.defaultChromLen;
  }
  renderFormulas(problemMeta());
}

function setSimButtonsDisabled(disabled) {
  document.querySelectorAll('[data-action="play"], [data-action="step"], [data-action="run-all"]').forEach((el) => {
    el.disabled = disabled;
  });
}

function setStopButtonsVisible(visible) {
  document.querySelectorAll('[data-action="stop"]').forEach((el) => {
    el.style.display = visible ? "" : "none";
  });
}

function stopAnim() {
  if (animTimer) {
    clearTimeout(animTimer);
    animTimer = null;
  }
  animating = false;
  setSimButtonsDisabled(false);
  setStopButtonsVisible(false);
}

function playAnim() {
  if (!currentSnap) initPopulation();
  stopAnim();
  animating = true;
  setSimButtonsDisabled(true);
  setStopButtonsVisible(true);
  setStatus(I18N[lang].status_anim);
  const delay = Math.max(0, parseInt(document.getElementById("input-anim-delay").value, 10) || 0);

  function tick() {
    if (!animating) return;
    const ok = stepGeneration();
    if (!ok || currentSnap.generation >= getParams().maxGen) {
      stopAnim();
      setStatus(I18N[lang].status_done);
      return;
    }
    animTimer = setTimeout(tick, delay);
  }
  tick();
}

function resetAll() {
  stopAnim();
  Object.keys(problemInstanceCache).forEach((k) => delete problemInstanceCache[k]);
  currentSnap = null;
  history = [];
  fitnessHistory = { gen: [], best: [], avg: [], worst: [] };
  plotMainInit = false;
  plotFitInit = false;
  document.getElementById("metric-best").textContent = "—";
  document.getElementById("metric-avg").textContent = "—";
  document.getElementById("metric-gen").textContent = "0";
  document.getElementById("metric-ref").textContent = "—";
  document.getElementById("plot-main").innerHTML = "";
  document.getElementById("plot-fitness").innerHTML = "";
  document.getElementById("bit-population").innerHTML = "";
  document.getElementById("bit-population").hidden = true;
  document.getElementById("stats-tbody").innerHTML = "";
  document.getElementById("step-desc").textContent = "—";
  document.getElementById("step-detail").innerHTML = "";
  document.getElementById("phase-strip").hidden = true;
  setStatus("");
  syncProblemFields();
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.getElementById("theme-dark").classList.toggle("active", theme === "dark");
  document.getElementById("theme-light").classList.toggle("active", theme === "light");
  try {
    localStorage.setItem("vizga-theme", theme);
  } catch (_) {}
  if (currentSnap) updateUI(currentSnap);
}

function onProblemOrSeedChange() {
  resetAll();
  syncProblemFields();
  initPopulation();
}

document.getElementById("select-problem").addEventListener("change", onProblemOrSeedChange);

document.getElementById("input-seed").addEventListener("change", onProblemOrSeedChange);

document.getElementById("slider-pc").addEventListener("input", (e) => {
  document.getElementById("out-pc").textContent = parseFloat(e.target.value).toFixed(2);
});

document.getElementById("slider-pm").addEventListener("input", (e) => {
  document.getElementById("out-pm").textContent = parseFloat(e.target.value).toFixed(2);
});

function wireActionButtons() {
  const handlers = {
    init: initPopulation,
    step: stepGeneration,
    play: playAnim,
    "run-all": runAllGenerations,
    stop: () => {
      animating = false;
      stopAnim();
      setStatus(I18N[lang].status_stopped);
    },
    reset: () => {
      resetAll();
      syncProblemFields();
      initPopulation();
    },
    "toggle-sidebar": toggleSidebar,
  };
  document.querySelectorAll("[data-action]").forEach((btn) => {
    const action = btn.getAttribute("data-action");
    if (!handlers[action]) return;
    btn.addEventListener("click", handlers[action]);
  });
}

document.getElementById("lang-fa").addEventListener("click", () => {
  lang = "fa";
  applyI18n();
  if (currentSnap) updateUI(currentSnap);
});
document.getElementById("lang-ar").addEventListener("click", () => {
  lang = "ar";
  applyI18n();
  if (currentSnap) updateUI(currentSnap);
});
document.getElementById("lang-en").addEventListener("click", () => {
  lang = "en";
  applyI18n();
  if (currentSnap) updateUI(currentSnap);
});

document.getElementById("theme-dark").addEventListener("click", () => setTheme("dark"));
document.getElementById("theme-light").addEventListener("click", () => setTheme("light"));

window.addEventListener("resize", () => {
  applySidebarLayout();
  resizePlots();
});

document.getElementById("btn-sidebar-close").addEventListener("click", () => setSidebarVisible(false));

try {
  const t = localStorage.getItem("vizga-theme");
  if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
} catch (_) {}

function boot() {
  applyI18n();
  syncProblemFields();
  initSidebarPrefs();
  initSidebarGutter();
  wireActionButtons();
  document.getElementById("phase-strip").hidden = true;
  initPopulation();
}

boot();
