const fs = require('fs');
const path = require('path');
const { readJSON } = require('../../lib/cache');
const ui = require('../../lib/ui');

const DATA = path.join(__dirname, '..', '..', 'data');
const num = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const jidOf = (p) => (typeof p === 'string' ? p : p?.phoneNumber || p?.id || '');
const loadJ = (f, d) => readJSON(path.join(DATA, f), d);
const saveJ = (f, v) => fs.writeFileSync(path.join(DATA, f), JSON.stringify(v, null, 2));
const isBotJid = (sock, j) => {
    const b = num(sock.user?.id),
        l = num(sock.user?.lid);
    return num(j) === b || (l && num(j) === l);
};

async function onJoin(sock, groupId, participants) {
    const cfg = loadJ('antiforeign.json', {})[groupId];
    if (!cfg?.enabled || !cfg.codes?.length) return;
    const meta = await sock.groupMetadata(groupId);
    const me = (meta.participants || []).find((p) => isBotJid(sock, p.id) || isBotJid(sock, p.phoneNumber));
    if (!me || !me.admin) return;
    for (const raw of participants || []) {
        const id = typeof raw === 'string' ? raw : raw.id;
        const p = (meta.participants || []).find((x) => x.id === id) || {};
        const phone = num(typeof raw === 'object' && raw.phoneNumber ? raw.phoneNumber : p.phoneNumber || id);
        if (id.endsWith('@lid') && !p.phoneNumber && !(typeof raw === 'object' && raw.phoneNumber)) continue;
        if (cfg.codes.some((c) => phone.startsWith(c))) continue;
        try {
            await sock.groupParticipantsUpdate(groupId, [id], 'remove');
            await sock.sendMessage(groupId, {
                text: ui.card('🌍', 'Anti-foreign', [`@${phone} was removed (number not allowed here).`]),
                mentions: [id],
            });
        } catch {}
    }
}

const P = (def) => ({ category: 'Admin', group: true, ...def });

module.exports = [
    P({
        name: 'link',
        aliases: ['gclink', 'grouplink'],
        admin: true,
        botAdmin: true,
        desc: 'Get the group invite link',
        usage: '.link',
        async run(c) {
            const code = await c.sock.groupInviteCode(c.chatId);
            return c.card('🔗', 'Group link', [`https://chat.whatsapp.com/${code}`]);
        },
    }),
    P({
        name: 'invite',
        admin: true,
        botAdmin: true,
        desc: 'DM the group link to a number',
        usage: '.invite 263712345678',
        async run(c) {
            const n = (c.argv[0] || '').replace(/\D/g, '');
            if (n.length < 7) return c.usage(this.usage);
            const code = await c.sock.groupInviteCode(c.chatId);
            const meta = await c.groupMetadata();
            await c.sock.sendMessage(n + '@s.whatsapp.net', {
                text: ui.card('📩', 'Group invite', [`You are invited to *${meta.subject}*`, `https://chat.whatsapp.com/${code}`]),
            });
            return c.reply('✅ Invite sent.');
        },
    }),
    P({
        name: 'leave',
        aliases: ['left', 'exitgroup', 'out'],
        owner: true,
        desc: 'Bot leaves this group',
        usage: '.leave',
        async run(c) {
            await c.reply('👋 Goodbye everyone!');
            await wait(800);
            await c.sock.groupLeave(c.chatId);
        },
    }),
    {
        name: 'join',
        category: 'Admin',
        owner: true,
        desc: 'Join a group by invite link',
        usage: '.join <chat.whatsapp.com link>',
        async run(c) {
            const code = (c.text.match(/chat\.whatsapp\.com\/([A-Za-z0-9]{10,})/) || [])[1];
            if (!code) return c.usage(this.usage);
            await c.sock.groupAcceptInvite(code);
            return c.reply('✅ Joined the group.');
        },
    },
    P({
        name: 'listonline',
        aliases: ['online', 'liston'],
        desc: 'Who is online in this group right now',
        usage: '.listonline',
        async run(c) {
            const { sock } = c;
            const meta = await c.groupMetadata();
            const ids = (meta.participants || []).map((p) => p.id).slice(0, 400);
            const online = new Set();
            const on = (u) => {
                for (const [j, p] of Object.entries(u?.presences || {}))
                    if (['available', 'composing', 'recording'].includes(p?.lastKnownPresence)) online.add(j);
            };
            sock.ev.on('presence.update', on);
            await c.reply(`🔎 Checking ${ids.length} members…`);
            try {
                for (let i = 0; i < ids.length; i += 20) {
                    await Promise.all(ids.slice(i, i + 20).map((j) => sock.presenceSubscribe(j).catch(() => {})));
                    await wait(150);
                }
                await wait(5000);
            } finally {
                sock.ev.off('presence.update', on);
            }
            const list = ids.filter((j) => online.has(j));
            if (!list.length) return c.reply('😴 Nobody showed as online (people hiding "last seen/online" can\'t be detected).');
            return c.send({
                text: ui.card(
                    '🟢',
                    `Online (${list.length})`,
                    list.map((j, i) => `${i + 1}. @${num(j)}`)
                ),
                mentions: list,
            });
        },
    }),
    P({
        name: 'kickall',
        admin: true,
        botAdmin: true,
        desc: 'Remove every non-admin (needs "confirm")',
        usage: '.kickall confirm',
        async run(c) {
            if ((c.argv[0] || '').toLowerCase() !== 'confirm')
                return c.card('⚠️', 'Kick all members', [
                    'This removes EVERY non-admin from the group.',
                    'Type *.kickall confirm* to proceed.',
                ]);
            const meta = await c.groupMetadata();
            const targets = (meta.participants || []).filter((p) => !p.admin && !isBotJid(c.sock, p.id)).map((p) => p.id);
            if (!targets.length) return c.reply('Nobody to remove.');
            await c.reply(`🧹 Removing ${targets.length} member(s)…`);
            let done = 0;
            for (let i = 0; i < targets.length; i += 5) {
                try {
                    await c.sock.groupParticipantsUpdate(c.chatId, targets.slice(i, i + 5), 'remove');
                    done += targets.slice(i, i + 5).length;
                } catch {}
                await wait(1500);
            }
            return c.card('✅', 'Kick all', [`Removed ${done}/${targets.length}.`]);
        },
    }),
    P({
        name: 'inactive',
        aliases: ['listinactive', 'ghosts'],
        admin: true,
        desc: 'Members who never sent a message (since the bot started counting)',
        usage: '.inactive',
        async run(c) {
            const counts = loadJ('messageCount.json', {})[c.chatId] || {};
            const meta = await c.groupMetadata();
            const quiet = (meta.participants || [])
                .filter((p) => !isBotJid(c.sock, p.id) && !(counts[p.id] > 0) && !(p.phoneNumber && counts[p.phoneNumber] > 0))
                .map((p) => p.id);
            if (!quiet.length) return c.reply('✅ Everyone has chatted at least once.');
            return c.send({
                text: ui.card(
                    '👻',
                    `Inactive (${quiet.length})`,
                    quiet
                        .slice(0, 80)
                        .map((j, i) => `${i + 1}. @${num(j)}`)
                        .concat(quiet.length > 80 ? [`…and ${quiet.length - 80} more`] : [])
                ),
                mentions: quiet.slice(0, 80),
            });
        },
    }),
    {
        name: 'poll',
        category: 'Admin',
        desc: 'Create a poll',
        usage: '.poll Question | option 1 | option 2 …',
        async run(c) {
            const parts = c.args
                .split('|')
                .map((s) => s.trim())
                .filter(Boolean);
            if (parts.length < 3) return c.usage(this.usage);
            await c.sock.sendMessage(c.chatId, { poll: { name: parts[0], values: parts.slice(1, 13), selectableCount: 1 } });
        },
    },
    P({
        name: 'requests',
        aliases: ['joinrequests'],
        admin: true,
        botAdmin: true,
        desc: 'List pending join requests',
        usage: '.requests',
        async run(c) {
            const list = await c.sock.groupRequestParticipantsList(c.chatId);
            if (!list?.length) return c.reply('📭 No pending requests.');
            const ids = list.map((x) => x.jid || x.id);
            return c.send({
                text: ui.card(
                    '📬',
                    `Join requests (${ids.length})`,
                    ids.map((j, i) => `${i + 1}. @${num(j)}`).concat(['', '.approveall  /  .rejectall'])
                ),
                mentions: ids,
            });
        },
    }),
    P({
        name: 'approveall',
        aliases: ['acceptall'],
        admin: true,
        botAdmin: true,
        desc: 'Approve all join requests',
        usage: '.approveall',
        async run(c) {
            const list = await c.sock.groupRequestParticipantsList(c.chatId);
            const ids = (list || []).map((x) => x.jid || x.id);
            if (!ids.length) return c.reply('📭 No pending requests.');
            await c.sock.groupRequestParticipantsUpdate(c.chatId, ids, 'approve');
            return c.card('✅', 'Approved', [`${ids.length} request(s) accepted.`]);
        },
    }),
    P({
        name: 'rejectall',
        admin: true,
        botAdmin: true,
        desc: 'Reject all join requests',
        usage: '.rejectall',
        async run(c) {
            const list = await c.sock.groupRequestParticipantsList(c.chatId);
            const ids = (list || []).map((x) => x.jid || x.id);
            if (!ids.length) return c.reply('📭 No pending requests.');
            await c.sock.groupRequestParticipantsUpdate(c.chatId, ids, 'reject');
            return c.card('🚫', 'Rejected', [`${ids.length} request(s) declined.`]);
        },
    }),
    P({
        name: 'ephemeral',
        aliases: ['disappear'],
        admin: true,
        botAdmin: true,
        desc: 'Disappearing messages: off / 24h / 7d / 90d',
        usage: '.ephemeral off|24h|7d|90d',
        async run(c) {
            const map = { off: 0, '24h': 86400, '1d': 86400, '7d': 604800, '90d': 7776000 };
            const k = (c.argv[0] || '').toLowerCase();
            if (!(k in map)) return c.usage(this.usage);
            await c.sock.groupToggleEphemeral(c.chatId, map[k]);
            return c.card('⏳', 'Disappearing messages', [k === 'off' ? 'Turned OFF' : `Set to ${k}`]);
        },
    }),
    P({
        name: 'setrules',
        admin: true,
        desc: 'Save the group rules',
        usage: '.setrules <text>  (or reply to a message)',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const all = loadJ('rules.json', {});
            all[c.chatId] = c.text;
            saveJ('rules.json', all);
            return c.card('📜', 'Rules saved', ['Members can read them with *.rules*']);
        },
    }),
    P({
        name: 'rules',
        desc: 'Show the group rules',
        usage: '.rules',
        async run(c) {
            const r = loadJ('rules.json', {})[c.chatId];
            return r ? c.card('📜', 'Group rules', [r]) : c.reply('No rules set yet. Admins can use *.setrules*');
        },
    }),
    P({
        name: 'lockinfo',
        admin: true,
        botAdmin: true,
        desc: 'Only admins can edit group info',
        usage: '.lockinfo',
        async run(c) {
            await c.sock.groupSettingUpdate(c.chatId, 'locked');
            return c.card('🔒', 'Group info', ['Only admins can edit group info now.']);
        },
    }),
    P({
        name: 'unlockinfo',
        admin: true,
        botAdmin: true,
        desc: 'Everyone can edit group info',
        usage: '.unlockinfo',
        async run(c) {
            await c.sock.groupSettingUpdate(c.chatId, 'unlocked');
            return c.card('🔓', 'Group info', ['Everyone can edit group info now.']);
        },
    }),
    P({
        name: 'admintag',
        aliases: ['tagadmins', 'calladmins'],
        desc: 'Mention all admins',
        usage: '.admintag [message]',
        async run(c) {
            const meta = await c.groupMetadata();
            const admins = (meta.participants || []).filter((p) => p.admin).map((p) => p.id);
            return c.send({
                text: ui.card('🛡️', 'Calling admins', [c.args || 'Your attention please', '', ...admins.map((j) => `@${num(j)}`)]),
                mentions: admins,
            });
        },
    }),
    P({
        name: 'vcf',
        aliases: ['exportcontacts'],
        admin: true,
        desc: 'Export members as a .vcf contacts file',
        usage: '.vcf',
        async run(c) {
            const meta = await c.groupMetadata();
            const rows = (meta.participants || [])
                .map((p) => ({ n: num(p.phoneNumber || p.id), lid: p.id.endsWith('@lid') && !p.phoneNumber }))
                .filter((r) => !r.lid && /^\d{6,}$/.test(r.n));
            if (!rows.length) return c.reply('❌ WhatsApp is hiding member numbers in this group.');
            const vcf = rows
                .map((r, i) => `BEGIN:VCARD\nVERSION:3.0\nFN:${meta.subject} ${i + 1}\nTEL;type=CELL;waid=${r.n}:+${r.n}\nEND:VCARD`)
                .join('\n');
            return c.send({
                document: Buffer.from(vcf),
                mimetype: 'text/vcard',
                fileName: `${meta.subject.replace(/[^\w-]+/g, '_')}.vcf`,
                caption: ui.card('📇', 'Contacts', [`${rows.length} member(s) exported`]),
            });
        },
    }),
    P({
        name: 'gpp',
        aliases: ['grouppp', 'gcpp'],
        desc: 'Get the group profile picture',
        usage: '.gpp',
        async run(c) {
            let url;
            try {
                url = await c.sock.profilePictureUrl(c.chatId, 'image');
            } catch {}
            if (!url) return c.reply('❌ This group has no profile picture.');
            return c.send({ image: { url }, caption: ui.card('🖼️', 'Group picture', []) });
        },
    }),
    P({
        name: 'antiforeign',
        aliases: ['antifake'],
        admin: true,
        botAdmin: true,
        desc: 'Auto-remove joiners whose number is not from allowed country codes',
        usage: '.antiforeign on 263,27  |  .antiforeign off',
        async run(c) {
            const all = loadJ('antiforeign.json', {});
            const a = (c.argv[0] || '').toLowerCase();
            if (a === 'off') {
                delete all[c.chatId];
                saveJ('antiforeign.json', all);
                return c.card('🌍', 'Anti-foreign', ['❌ OFF']);
            }
            if (a === 'on') {
                const codes = (c.argv[1] || '')
                    .split(',')
                    .map((x) => x.replace(/\D/g, ''))
                    .filter(Boolean);
                if (!codes.length) return c.usage(this.usage);
                all[c.chatId] = { enabled: true, codes };
                saveJ('antiforeign.json', all);
                return c.card('🌍', 'Anti-foreign', [
                    `✅ ON — only numbers starting with: ${codes.join(', ')}`,
                    'New members from other countries are removed.',
                ]);
            }
            const cur = all[c.chatId];
            return c.card('🌍', 'Anti-foreign', [
                cur ? `✅ ON — allowed: ${cur.codes.join(', ')}` : '❌ OFF',
                '',
                '.antiforeign on 263,27',
                '.antiforeign off',
            ]);
        },
    }),
];
module.exports.onJoin = onJoin;
