const dns = require('dns'), tls = require('tls'), https = require('https');
dns.setDefaultResultOrder('ipv4first');
const hosts = ['web.whatsapp.com', 'mmg.whatsapp.net', 'media.fhre1-1.fna.whatsapp.net', 'media-jnb1-1.cdn.whatsapp.net', 'g.whatsapp.net', 'www.google.com'];
const t = (h) => new Promise((res) => {
    const t0 = Date.now();
    dns.lookup(h, { all: true }, (e, a) => {
        if (e) return res(`${h}: DNS FAIL ${e.code}`);
        const s = tls.connect({ host: a[0].address, port: 443, servername: h, timeout: 8000 }, () => {
            res(`${h}: OK ${a[0].address} tls=${s.getProtocol()} ${Date.now() - t0}ms`);
            s.destroy();
        });
        s.on('error', (er) => res(`${h}: TLS FAIL ${er.code || er.message}`));
        s.on('timeout', () => { res(`${h}: TIMEOUT`); s.destroy(); });
    });
});
(async () => {
    console.log('node', process.version);
    for (const h of hosts) console.log(await t(h));
    const body = Buffer.alloc(2 * 1024 * 1024, 1);
    const r = https.request({ host: 'mmg.whatsapp.net', path: '/', method: 'POST', headers: { 'Content-Length': body.length }, timeout: 15000 }, (rs) => { console.log('POST 2MB to mmg.whatsapp.net -> HTTP', rs.statusCode); rs.resume(); });
    r.on('error', (e) => console.log('POST 2MB FAIL', e.code || e.message));
    r.on('timeout', () => { console.log('POST 2MB TIMEOUT'); r.destroy(); });
    r.end(body);
})();
