const fs = require('fs');
const path = require('path');
const ui = require('../../lib/ui');
const FILE = path.join(__dirname, '../../data/personal.json');
const load = () => {
    try {
        return JSON.parse(fs.readFileSync(FILE));
    } catch {
        return {};
    }
};
const save = (d) => fs.writeFileSync(FILE, JSON.stringify(d));
const P = (name, usage, run, extra = {}) => ({ name, usage, category: 'Personal', run, ...extra });

function list(add, show, del, key, icon) {
    return [
        P(add, `.${add} <text>`, (c) => {
            if (!c.args) return c.usage(`.${add} <text>`);
            const d = load(),
                u = (d[c.senderId] ||= {});
            (u[key] ||= []).push(c.args.slice(0, 500));
            u[key] = u[key].slice(-50);
            save(d);
            return c.reply('✅ Saved.');
        }),
        P(show, `.${show}`, (c) => {
            const l = load()[c.senderId]?.[key] || [];
            return c.reply(ui.card(icon, show, l.length ? l.map((x, i) => `${i + 1}. ${x}`) : ['Nothing saved.']));
        }),
        P(del, `.${del} <number>`, (c) => {
            const d = load(),
                l = d[c.senderId]?.[key],
                i = parseInt(c.args, 10) - 1;
            if (!l?.[i]) return c.reply('❌ No item with that number.');
            l.splice(i, 1);
            save(d);
            return c.reply('🗑️ Removed.');
        }),
    ];
}

module.exports = [
    ...list('note', 'notes', 'delnote', 'notes', '📝'),
    ...list('todo', 'todos', 'done', 'todos', '☑️'),
    ...list('goal', 'goals', 'delgoal', 'goals', '🎯'),
    P('remind', '.remind <minutes> <text>', (c) => {
        const m = Number(c.argv[0]),
            text = c.argv.slice(1).join(' ');
        if (!(m > 0 && m <= 1440) || !text) return c.usage('.remind <minutes 1-1440> <text>');
        setTimeout(() => c.reply(`⏰ Reminder: ${text}`).catch(() => {}), m * 60000);
        return c.reply(`✅ I'll remind you in ${m} min (lost if the bot restarts).`);
    }),
    P('runtime', '.runtime', (c) => {
        const s = process.uptime() | 0;
        return c.reply(`⏱️ ${(s / 3600) | 0}h ${((s % 3600) / 60) | 0}m ${s % 60}s`);
    }),
    P(
        'setbio',
        '.setbio <text>',
        async (c) => {
            if (!c.args) return c.usage('.setbio <text>');
            await c.sock.updateProfileStatus(c.args.slice(0, 139));
            return c.reply('✅ Bio updated.');
        },
        { owner: true }
    ),
    P(
        'setname',
        '.setname <name>',
        async (c) => {
            if (!c.args) return c.usage('.setname <name>');
            await c.sock.updateProfileName(c.args.slice(0, 25));
            return c.reply('✅ Name updated.');
        },
        { owner: true }
    ),
    ...['block', 'unblock'].map((a) =>
        P(
            a,
            `.${a} @user`,
            async (c) => {
                const jid = c.mentioned?.[0] || (!c.isGroup && c.chatId);
                if (!jid) return c.usage(`.${a} @user`);
                await c.reply(`✅ ${a}ing.`);
                await c.sock.updateBlockStatus(jid, a);
            },
            { owner: true }
        )
    ),
];
