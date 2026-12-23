const os = require('os');
const loader = require('../../lib/pluginLoader');

const fmtUp = (s) => {
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return `${d ? d + 'd ' : ''}${h}h ${m}m`;
};
const mb = (b) => `${Math.round(b / 1048576)} MB`;

module.exports = {
    name: 'status',
    aliases: ['botstatus', 'health', 'info2'],
    category: 'Owner',
    desc: 'Bot health: uptime, memory, WhatsApp library, identity, plugins',
    usage: '.status',
    owner: true,

    async run(c) {
        const { sock, message } = c;
        const t = Number(message?.messageTimestamp) * 1000;
        const latency = t ? Math.max(0, Date.now() - t) : null;
        const mem = process.memoryUsage();
        const st = loader.stats();
        const me = String(sock.user?.id || '').split(':')[0].split('@')[0];
        const open = sock.ws?.isOpen !== false && !sock.ws?.isClosed;

        let autovv = false, saved = 0;
        try {
            const a = require('./autovv');
            autovv = a.isOn();
            saved = a.savedCount();
        } catch {}

        const lib = global.__baileysSource || '@whiskeysockets/baileys';
        const lines = [
            `🟢 Connection: ${open ? 'online' : 'reconnecting…'}`,
            `📱 Linked as: ${me || '—'}`,
            `🪪 Identity: ${sock.__identity || 'unknown'}`,
            `📚 WhatsApp lib: ${lib}`,
            `⏱️ Uptime: ${fmtUp(process.uptime())}`,
            latency !== null ? `⚡ Response: ${latency} ms` : '',
            `🧠 Memory: ${mb(mem.rss)} used (heap ${mb(mem.heapUsed)}), host ${mb(os.freemem())} free`,
            `🧩 Plugins: ${st.loaded} loaded${st.failed ? `, ${st.failed} failed ⚠️` : ''}`,
            `👁️ Auto view-once: ${autovv ? `ON (${saved} saved)` : 'OFF'}`,
            `🖼️ Quote card: ${sock.__ownerPfp ? 'profile picture loaded' : 'no profile picture'}`,
            `🟩 Node ${process.version} • ${os.platform()}`,
        ].filter(Boolean);
        await c.card('📊', 'Bot status', lines);
    },
};
