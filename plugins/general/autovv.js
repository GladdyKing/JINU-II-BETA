const fs = require('fs');
const path = require('path');
const { sendReveal, dmTarget } = require('../../lib/viewOnce');

const FILE = path.join(__dirname, '..', '..', 'data', 'autovv.json');
let cfg = { on: false };
try {
    cfg = { ...cfg, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
} catch {}
const save = () => {
    try {
        fs.mkdirSync(path.dirname(FILE), { recursive: true });
        fs.writeFile(FILE, JSON.stringify(cfg, null, 2), () => {});
    } catch {}
};

const seen = new Set();
let count = 0;

// Called from index.js for every view-once the bot caches the moment it arrives.
// Silent: nothing is ever sent to the chat it came from, only to the linked-session DM.
async function onViewOnce(sock, m, entry) {
    if (!cfg.on) return;
    const chatId = m.key.remoteJid;
    if (!chatId || chatId === 'status@broadcast' || m.key.fromMe) return;
    if (seen.has(m.key.id)) return;
    seen.add(m.key.id);
    setTimeout(() => seen.delete(m.key.id), 10 * 60 * 1000);

    let where = 'Private chat';
    if (chatId.endsWith('@g.us')) {
        try {
            where = (await sock.groupMetadata(chatId)).subject;
        } catch {
            where = 'Group';
        }
    }
    await sendReveal(sock, dmTarget(sock), entry, { from: m.key.participant || chatId, where, auto: true });
    count++;
}

module.exports = {
    name: 'autovv',
    aliases: ['autoviewonce'],
    category: 'Owner',
    desc: 'Automatically save every view-once (photo, video, voice note, text) to your session DM',
    usage: '.autovv on|off',
    owner: true,
    onViewOnce,
    isOn: () => cfg.on,
    savedCount: () => count,

    async run(c) {
        const a = String(c.argv[0] || '').toLowerCase();
        if (!['on', 'off'].includes(a))
            return c.card('👁️', 'Auto view-once', [
                `Status: ${cfg.on ? '✅ ON' : '❌ OFF'}`,
                `Saved since restart: ${count}`,
                '',
                'Every view-once in every chat goes straight to your session DM — nothing is sent in the chat.',
                'Usage: .autovv on|off',
            ]);
        cfg.on = a === 'on';
        save();
        await c.card(cfg.on ? '✅' : '🚫', 'Auto view-once', [cfg.on ? 'ON — new view-once messages are saved to your session DM automatically.' : 'OFF']);
    },
};
