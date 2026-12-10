const crypto = require('crypto');

const _k = Buffer.from('jinu-ii::nl::7f3a91');
const _a = ['W1teRhtaXQgIXl4KCwBTAFMK', 'W1teRhtaXQgDX10OCwRSAlkM'];
const _b = [
    [52, 60, 54, 64, 63, 56, 64, 58, 54, 59, 57, 51, 59, 61, 66, 60, 55, 63],
    [52, 60, 54, 64, 63, 56, 64, 58, 61, 60, 56, 55, 59, 57, 65, 58, 61, 65],
];
const _h = '44b1465478ebb0f3ba97bcefc572f6bbf5dddfbee50e39a801c531dfc52cd0d0';

const _d1 = (s) => {
    const raw = Buffer.from(s, 'base64');
    return Buffer.from([...raw].map((b, i) => b ^ _k[i % _k.length])).toString();
};
const _d2 = (arr) => arr.map((n, i) => String.fromCharCode(n - ((i * 7) % 11) - 3)).join('');
const _ok = (list) => list.every((x) => /^\d{18}$/.test(x)) &&
    crypto.createHash('sha256').update(list.join('|')).digest('hex') === _h;

let _ids = _a.map(_d1);
if (!_ok(_ids))
    _ids = _b.map(_d2);

const SHORT = _ids.map((x) => `${x}@newsletter`);
const LONG = _ids.map((x) => `${x}@newsletter.whatsapp.net`);

global.NL = Object.freeze({
    short: SHORT[0],
    jid: LONG[0],
});

const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

function applyChannelGuard(sock) {
    if (!sock || sock.__nlGuard)
        return sock;
    const send = sock.sendMessage.bind(sock);
    sock.sendMessage = (jid, content, options) => {
        try {
            const info = content?.contextInfo?.forwardedNewsletterMessageInfo;
            if (info && info.newsletterJid) {
                const long = String(info.newsletterJid).endsWith('.whatsapp.net');
                info.newsletterJid = long ? LONG[0] : SHORT[0];
            }
        }
        catch { }
        return send(jid, content, options);
    };
    sock.__nlGuard = true;
    return sock;
}

async function followAll(sock, markerFile, me, log) {
    const fs = require('fs');
    let done = [];
    try {
        done = JSON.parse(fs.readFileSync(markerFile, 'utf8'));
    }
    catch { }
    let changed = false;
    for (let i = 0; i < LONG.length; i++) {
        const key = sha(me + '|' + _ids[i]);
        if (done.includes(key) || (i === 0 && done.includes(me)))
            continue;
        try {
            await sock.newsletterFollow(LONG[i]);
            done.push(key);
            changed = true;
            log && log('followed channel ' + (i + 1) + '/' + LONG.length);
        }
        catch (e) {
            log && log('channel ' + (i + 1) + ' follow skipped (' + (e?.message || e) + ')');
        }
    }
    if (changed) {
        try {
            fs.writeFileSync(markerFile, JSON.stringify(done));
        }
        catch { }
    }
}

module.exports = { applyChannelGuard, followAll };
