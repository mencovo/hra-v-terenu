// Napodobenina služeb Apps Scriptu, aby šel Code.gs spustit v Node.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
module.exports = function (data) {
  const listy = {}, cache = {}, vlast = { SUL: 'test' }, posta = [];
  const list = n => {
    const v = listy[n];
    const doplň = (r, s) => { while (v.length < r) v.push([]); v.forEach(x => { while (x.length < s) x.push(''); }); };
    return {
      getDataRange: () => ({ getValues: () => { const s = Math.max(1, ...v.map(r => r.length)); doplň(v.length, s); return v.map(r => r.slice()); } }),
      getLastRow: () => v.length, getMaxRows: () => 1000,
      getRange: (r, s, vr = 1, vs = 1) => ({
        setValue: x => { doplň(r, s); v[r - 1][s - 1] = x; },
        setValues: h => { doplň(r + vr - 1, s + vs - 1); h.forEach((q, i) => q.forEach((x, j) => { v[r - 1 + i][s - 1 + j] = x; })); }
      }),
      appendRow: r => v.push(r.map(x => typeof x === 'string' && x[0] === "'" ? x.slice(1) : x)),
      deleteRow: r => v.splice(r - 1, 1)
    };
  };
  Object.keys(data).forEach(k => { listy[k] = data[k].map(r => r.slice()); });
  const g = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => listy[n] ? list(n) : null }), flush() {}, getUi() { throw new Error('Cannot call getUi from this context'); } },
    CacheService: { getScriptCache: () => ({ get: k => k in cache ? cache[k] : null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => vlast[k] || null, setProperty: (k, v) => { vlast[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: m => posta.push(m) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, Charset: {},
      computeDigest: (a, t) => [...crypto.createHash('sha256').update(t).digest()].map(b => b > 127 ? b - 256 : b),
      formatDate: (d, tz, f) => { const s = new Intl.DateTimeFormat('sv-SE', { timeZone: tz }).format(d); return f === 'yyyy-MM-dd' ? s : s.split('-').reverse().map(Number).join('. '); }
    }
  };
  vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8'), g);
  return { g, listy, cache, posta, api: (a, t, d) => JSON.parse(JSON.stringify(g.api(a, t, d))) };
};
