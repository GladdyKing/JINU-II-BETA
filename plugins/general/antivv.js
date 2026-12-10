const fs = require('fs');
const path = require('path');
const { buildPayload } = require('../../lib/viewOnce');
const isAdmin = require('../../lib/isAdmin');
const ui = require('../../lib/ui');

const FILE = path.join(__dirname, '..', '..', 'data', 'antivv.json');
let cfg = { chats: {}, dm: false, all: false };
try {
    cfg = { ...cfg, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
} catch {}
const save = () => fs.writeFile(FILE, JSON.stringify(cfg, null, 2), () => {});

const num = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];
const seen = new Set();

async function onViewOnce(sock, m, entry) {
    const chatId = m.key.remoteJid;
    if (!chatId || chatId === 'status@broadcast' || m.key.fromMe) return;
    if (!(cfg.all || cfg.chats[chatId])) return;
    if (seen.has(m.key.id)) return;
    seen.add(m.key.id);
    setTimeout(() => seen.delete(m.key.id), 10 * 60 * 1000);

    const sender = m.key.participant || chatId;
    const icon = entry.type === 'image' ? '🖼️' : entry.type === 'video' ? '🎥' : '🎙️';
    const cap = ui.card(
        icon,
        'Anti view-once',
        [`👤 From: @${num(sender)}`, entry.node?.caption ? `📝 ${entry.node.caption}` : ''].filter(Boolean)
    );
    const payload = { ...buildPayload(entry, cap), mentions: [sender] };
    if (entry.type === 'audio') {
        await sock.sendMessage(chatId, payload, { quoted: m });
        await sock.sendMessage(chatId, { text: cap, mentions: [sender] });
    } else {
        await sock.sendMessage(chatId, payload, { quoted: m });
    }
    if (cfg.dm) {
        const owner = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : null;
        if (owner && owner !== chatId) {
            const where = chatId.endsWith('@g.us') ? 'group' : 'private chat';
            await sock.sendMessage(owner, { ...buildPayload(entry, `${cap}\n📍 ${where}`), mentions: [sender] }).catch(() => {});
        }
    }
}

module.exports = {
    name: 'antivv',
    aliases: ['antiviewonce'],
    category: 'General',
    desc: 'Auto-reveal view-once media',
    usage: '.antivv on|off|dm|all|status',
    onViewOnce,
    async run(ctx) {
        const { sock, chatId, isGroup, isOwner, senderId, message, argv } = ctx;
        const a = (argv[0] || 'status').toLowerCase();
        const flag = (v) => (v === 'on' || v === 'enable' ? true : v === 'off' || v === 'disable' ? false : null);

        let allowed = isOwner || message.key.fromMe;
        if (!allowed && isGroup) allowed = !!(await isAdmin(sock, chatId, senderId)).isSenderAdmin;

        if (a === 'status') {
            return ctx.card('👁️', 'Anti view-once', [
                `This chat: ${cfg.all || cfg.chats[chatId] ? '✅ ON' : '❌ OFF'}`,
                `All chats: ${cfg.all ? '✅ ON' : '❌ OFF'}`,
                `Copy to owner DM: ${cfg.dm ? '✅ ON' : '❌ OFF'}`,
                '',
                '.antivv on / off — this chat',
                '.antivv dm on / off — owner DM copy',
                '.antivv all on / off — every chat',
            ]);
        }
        if (!allowed)
            return ctx.send({
                text: ui.denied(isGroup ? 'Only group admins or the owner can change this.' : 'Only the owner can change this.'),
            });

        if (a === 'dm' || a === 'all') {
            if (!isOwner && !message.key.fromMe) return ctx.send({ text: ui.denied('Owner only.') });
            const v = flag((argv[1] || '').toLowerCase());
            if (v === null) return ctx.usage(`.antivv ${a} on|off`);
            cfg[a] = v;
            save();
            return ctx.card('👁️', 'Anti view-once', [
                a === 'dm' ? `Owner DM copy: ${v ? '✅ ON' : '❌ OFF'}` : `All chats: ${v ? '✅ ON' : '❌ OFF'}`,
            ]);
        }
        const v = flag(a);
        if (v === null) return ctx.usage('.antivv on|off|dm|all|status');
        if (v) cfg.chats[chatId] = true;
        else delete cfg.chats[chatId];
        save();
        return ctx.card('👁️', 'Anti view-once', [
            v ? '✅ ON — view-once media sent here will be revealed (sender is named).' : '❌ OFF for this chat.',
        ]);
    },
};
