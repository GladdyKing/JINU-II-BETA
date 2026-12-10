const fs = require('fs');

const _files = new Map();
function readJSON(file, fallback) {
    try {
        const st = fs.statSync(file);
        const c = _files.get(file);
        if (c && c.m === st.mtimeMs) return c.v;
        const v = JSON.parse(fs.readFileSync(file, 'utf8'));
        _files.set(file, { m: st.mtimeMs, v });
        return v;
    } catch {
        return fallback;
    }
}

const _gm = new Map();
const GM_TTL = 2 * 60 * 1000;
const gm = {
    get: (jid) => {
        const e = _gm.get(jid);
        if (e && Date.now() - e.t < GM_TTL) return e.v;
        _gm.delete(jid);
        return undefined;
    },
    set: (jid, v) => {
        _gm.set(jid, { v, t: Date.now() });
        if (_gm.size > 300) _gm.delete(_gm.keys().next().value);
    },
    del: (jid) => _gm.delete(jid),
};

function debouncedWriter(file, getData, ms = 15000) {
    let timer = null;
    const flush = () => {
        timer = null;
        fs.writeFile(file, JSON.stringify(getData(), null, 2), () => {});
    };
    const schedule = () => {
        if (!timer) {
            timer = setTimeout(flush, ms);
            timer.unref?.();
        }
    };
    process.on('exit', () => {
        if (timer)
            try {
                fs.writeFileSync(file, JSON.stringify(getData(), null, 2));
            } catch {}
    });
    return schedule;
}

module.exports = { readJSON, gm, debouncedWriter };
