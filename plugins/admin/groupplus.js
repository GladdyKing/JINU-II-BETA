const extras = require('../../lib/extras');
const num = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];
const jidsFrom = (c) => {
    const nums = String(c.args || '').match(/\d{7,15}/g) || [];
    return [...new Set([...(c.mentioned || []), ...nums.map((n) => n + '@s.whatsapp.net')])];
};

const reqAction = (name, action, label) => ({
    name,
    category: 'Admin',
    group: true,
    admin: true,
    botAdmin: true,
    desc: `${label} specific join requests`,
    usage: `.${name} 2637xxxxxxx [more numbers]`,
    async run(c) {
        const ids = jidsFrom(c);
        if (!ids.length) return c.usage(`.${name} 2637xxxxxxx 2637yyyyyyy`);
        const pending = ((await c.sock.groupRequestParticipantsList(c.chatId)) || []).map((x) => x.jid || x.id);
        const target = ids.filter((j) => pending.some((p) => num(p) === num(j)));
        if (!target.length) return c.card('📭', 'No match', ['None of those numbers have a pending request']);
        const real = pending.filter((p) => target.some((j) => num(j) === num(p)));
        await c.sock.groupRequestParticipantsUpdate(c.chatId, real, action);
        await c.card(
            '✅',
            `${label} done`,
            real.map((j) => '• ' + num(j))
        );
    },
});

function parseChannelPost(text) {
    const m = String(text || '').match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)/i);
    return m ? { code: m[1], serverId: m[2] } : null;
}
async function react(c, emojis) {
    const link = parseChannelPost(c.args);
    if (!link) return c.usage('.chreact https://whatsapp.com/channel/<code>/<post id> ❤️');
    const meta = await c.sock.newsletterMetadata('invite', link.code);
    const emoji = emojis[Math.floor(Math.random() * emojis.length)];
    await c.sock.newsletterReactMessage(meta.id, link.serverId, emoji);
    await c.card('✅', 'Reacted', [`Channel: ${meta.name || meta.id}`, `Emoji: ${emoji}`]);
}
const emojisIn = (t) =>
    String(t)
        .replace(/https?:\/\/\S+/g, '')
        .match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu) || [];

module.exports = [
    {
        name: 'updategname',
        category: 'Admin',
        group: true,
        admin: true,
        botAdmin: true,
        desc: 'Change the group name',
        usage: '.updategname <new name>',
        async run(c) {
            if (!c.args) return c.usage('.updategname <new name>');
            await c.sock.groupUpdateSubject(c.chatId, c.args.trim().slice(0, 100));
            await c.card('✅', 'Group name updated', [c.args.trim().slice(0, 100)]);
        },
    },
    {
        name: 'updategdesc',
        category: 'Admin',
        group: true,
        admin: true,
        botAdmin: true,
        desc: 'Change the group description',
        usage: '.updategdesc <text>',
        async run(c) {
            if (!c.args) return c.usage('.updategdesc <text>');
            await c.sock.groupUpdateDescription(c.chatId, c.args.trim().slice(0, 2000));
            await c.card('✅', 'Group description updated', ['Done']);
        },
    },
    {
        name: 'newgc',
        aliases: ['creategc'],
        category: 'Owner',
        owner: true,
        desc: 'Create a new group (you are added)',
        usage: '.newgc <group name>',
        async run(c) {
            if (!c.args) return c.usage('.newgc <group name>');
            const me = c.senderId.includes('@lid') ? c.sock.user.id.split(':')[0] + '@s.whatsapp.net' : c.senderId;
            const g = await c.sock.groupCreate(c.args.trim().slice(0, 100), [me]);
            let link = '';
            try {
                link = 'https://chat.whatsapp.com/' + (await c.sock.groupInviteCode(g.id));
            } catch {}
            await c.card('✅', 'Group created', [`Name: ${g.subject}`, link && `Link: ${link}`].filter(Boolean));
        },
    },
    reqAction('accept', 'approve', 'Accept'),
    reqAction('reject', 'reject', 'Reject'),
    {
        name: 'autoapprove',
        category: 'Admin',
        group: true,
        admin: true,
        botAdmin: true,
        desc: 'Auto-accept join requests in this group',
        usage: '.autoapprove on|off',
        async run(c) {
            const v = String(c.args).trim().toLowerCase();
            const cfg = extras.read();
            cfg.autoapprove = cfg.autoapprove || {};
            if (!['on', 'off'].includes(v))
                return c.card('📬', 'Auto-approve', [
                    `Status: ${cfg.autoapprove[c.chatId] ? 'ON ✅' : 'OFF ❌'}`,
                    'Usage: .autoapprove on|off',
                ]);
            cfg.autoapprove[c.chatId] = v === 'on';
            extras.write(cfg);
            await c.card(v === 'on' ? '✅' : '🚫', 'Auto-approve', [`Now ${v.toUpperCase()}`]);
        },
    },
    {
        name: 'antistatus',
        category: 'Admin',
        group: true,
        admin: true,
        botAdmin: true,
        desc: 'Delete group-status mention spam (on / kick / off)',
        usage: '.antistatus on|kick|off',
        async run(c) {
            const v = String(c.args).trim().toLowerCase();
            const cfg = extras.read();
            cfg.antistatus = cfg.antistatus || {};
            if (!['on', 'kick', 'off'].includes(v))
                return c.card('🚫', 'Anti-status', [
                    `Status: ${cfg.antistatus[c.chatId] ? String(cfg.antistatus[c.chatId]).toUpperCase() : 'OFF'}`,
                    'on = delete the message',
                    'kick = delete + remove sender',
                    'Admins are never touched',
                ]);
            if (v === 'off') delete cfg.antistatus[c.chatId];
            else cfg.antistatus[c.chatId] = v;
            extras.write(cfg);
            await c.card(v === 'off' ? '🚫' : '✅', 'Anti-status', [`Now ${v.toUpperCase()}`]);
        },
    },
    {
        name: 'chreact',
        category: 'Owner',
        owner: true,
        desc: 'React to a channel post',
        usage: '.chreact <channel post link> <emoji>',
        async run(c) {
            const e = emojisIn(c.args);
            await react(c, e.length ? [e[0]] : ['❤️']);
        },
    },
    {
        name: 'chreact2',
        category: 'Owner',
        owner: true,
        desc: 'React to a channel post with a random emoji from your list',
        usage: '.chreact2 <channel post link> 😂 🔥 ❤️',
        async run(c) {
            const e = emojisIn(c.args);
            await react(c, e.length ? e : ['❤️', '🔥', '😂', '👏']);
        },
    },
];
