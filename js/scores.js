const Scores = (() => {
  const LB_KEY = 'walker_leaderboard_fallback';
  const API_URL = typeof SCORES_API_URL !== 'undefined' ? SCORES_API_URL : '';
  const PLACEHOLDER = 'PEGA_AQUI_TU_URL';

  let cache = [];
  let configured = API_URL && !API_URL.includes(PLACEHOLDER);

  function loadLocal() {
    try {
      const raw = localStorage.getItem(LB_KEY);
      cache = raw ? JSON.parse(raw) : [];
    } catch {
      cache = [];
    }
    return cache;
  }

  function saveLocal(lb) {
    localStorage.setItem(LB_KEY, JSON.stringify(lb));
    cache = lb;
    return cache;
  }

  function normalizeList(data) {
    if (!Array.isArray(data)) return [];
    return data
      .map((e) => ({
        name: String(e.name || '').trim().substring(0, 8),
        score: parseInt(e.score, 10) || 0,
      }))
      .filter((e) => e.name && e.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  function isConfigured() {
    return configured;
  }

  async function fetchLeaderboard() {
    if (!configured) {
      return loadLocal();
    }

    try {
      const url = API_URL + '?action=list&t=' + Date.now();
      const res = await fetch(url, { redirect: 'follow' });
      const data = await res.json();
      if (Array.isArray(data)) {
        cache = normalizeList(data);
        return cache;
      }
      if (data.leaderboard) {
        cache = normalizeList(data.leaderboard);
        return cache;
      }
    } catch (_) {
      // fall through to local
    }

    if (!cache.length) loadLocal();
    return cache;
  }

  async function submitScore(name, score) {
    const cleanName = String(name || '').trim().substring(0, 8).toUpperCase();
    const cleanScore = parseInt(score, 10) || 0;

    if (!configured) {
      const lb = loadLocal();
      lb.push({ name: cleanName, score: cleanScore });
      return saveLocal(normalizeList(lb));
    }

    // Apps Script needs GET-based calls to avoid CORS preflight on file:// origins
    const params = new URLSearchParams({
      action: 'add',
      name: cleanName,
      score: cleanScore,
    });
    const res = await fetch(API_URL + '?' + params.toString(), { redirect: 'follow' });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    cache = normalizeList(data.leaderboard || []);
    return cache;
  }

  function qualifies(score) {
    const lb = cache.length ? cache : loadLocal();
    if (lb.length < 10) return true;
    const cutoff = lb[lb.length - 1].score;
    return score >= cutoff;
  }

  function getCache() {
    return cache.length ? cache : loadLocal();
  }

  function getBest() {
    const lb = getCache();
    return lb.length ? lb[0].score : 0;
  }

  loadLocal();

  return {
    isConfigured,
    fetchLeaderboard,
    submitScore,
    qualifies,
    getCache,
    getBest,
  };
})();
