const fs = require('fs');
const path = require('path');
const settings = require('../../settings');
const extras = require('../../lib/extras');
const { getSudoList, removeSudo, addWelcome, addGoodbye } = require('../../lib/index');

const DATA = path.join(__dirname, '..', '..', 'data');
const rj = (f, d) => {
    try {
        return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
    } catch {
        return d;
    }
};
const wj = (f, v) => fs.writeFileSync(path.join(DATA, f), JSON.stringify(v, null, 2));
const flag = (s) => {
    s = String(s || '')
        .trim()
        .toLowerCase();
    return ['on', 'true', 'enable', '1'].includes(s) ? true : ['off', 'false', 'disable', '0'].includes(s) ? false : null;
};
const num = (j) =>
    String(j || '')
        .split('@')[0]
        .split(':')[0];

function saveSetting(key, value) {
    const cur = rj('botsettings.json', {});
    cur[key] = value;
    wj('botsettings.json', cur);
    settings[key] = value;
}

const textSetting = (name, key, label, extra = {}) => ({
    name,
    category: 'Owner',
    owner: true,
    desc: `Change the bot ${label}`,
    usage: `.${name} <new ${label}>`,
    ...extra,
    async run(c) {
        if (!c.args) return c.card('⚙️', label, [`Current: ${settings[key] || '—'}`, `Usage: .${name} <new ${label}>`]);
        saveSetting(key, c.args.trim());
        if (key === 'botName') saveSetting('quoteName', `© ${c.args.trim()}`);
        await c.card('✅', 'Updated', [`${label}: ${c.args.trim()}`]);
    },
});

const toggleFile = (name, file, key, label, desc) => ({
    name,
    category: 'Owner',
    owner: true,
    desc,
    usage: `.${name} on|off`,
    async run(c) {
        const v = flag(c.args);
        const cur = rj(file, {});
        if (v === null) return c.card('⚙️', label, [`Status: ${cur[key] ? 'ON ✅' : 'OFF ❌'}`, `Usage: .${name} on|off`]);
        cur[key] = v;
        wj(file, cur);
        await c.card(v ? '✅' : '🚫', label, [`${label} is now ${v ? 'ON' : 'OFF'}`]);
    },
});

module.exports = [
    {
        name: 'prefix',
        category: 'Owner',
        owner: true,
        desc: 'Change the command prefix',
        usage: '.prefix <symbol>  |  .prefix .  (reset)',
        async run(c) {
            const { valid, current } = require('../../lib/prefix');
            const p = String(c.args || '').trim();
            if (!p)
                return c.card('⚙️', 'Prefix', [
                    `Current: ${current()}`,
                    'Usage: .prefix ! (1-3 symbols, no letters/numbers)',
                    'Reset: .prefix .',
                ]);
            if (!valid(p))
                return c.card('❌', 'Invalid prefix', ['Use 1–3 symbols like  !  #  /  $  ~  ,', 'No letters, numbers or spaces']);
            saveSetting('prefix', p);
            await c.card(
                '✅',
                'Prefix changed',
                [`New prefix: ${p}`, `Try: ${p}ping`, p === '.' ? '' : 'To reset anytime: .prefix .'].filter(Boolean)
            );
        },
    },
    textSetting('botname', 'botName', 'name'),
    textSetting('ownername', 'botOwner', 'owner name'),
    textSetting('stickername', 'packname', 'sticker pack name'),
    textSetting('description', 'description', 'description'),
    {
        name: 'ownernumber',
        category: 'Owner',
        owner: true,
        desc: 'Change the owner number',
        usage: '.ownernumber 263xxxxxxxxx',
        async run(c) {
            const n = String(c.args || '').replace(/\D/g, '');
            if (n.length < 7) return c.card('⚙️', 'Owner number', [`Current: ${settings.ownerNumber}`, 'Usage: .ownernumber 263xxxxxxxxx']);
            saveSetting('ownerNumber', n);
            await c.card('✅', 'Updated', [`Owner number: ${n}`]);
        },
    },
    {
        name: 'listsudo',
        category: 'Owner',
        owner: true,
        desc: 'List sudo users',
        usage: '.listsudo',
        async run(c) {
            const l = await getSudoList();
            if (!l?.length) return c.card('👑', 'Sudo users', ['No sudo users yet', 'Add one: .sudo add @user']);
            await c.send({
                text: `╭─「 👑 *sᴜᴅᴏ ᴜsᴇʀs* 」\n${l.map((j, i) => `│ ${i + 1}. @${num(j)}`).join('\n')}\n╰──────────`,
                mentions: l,
            });
        },
    },
    {
        name: 'delsudo',
        category: 'Owner',
        owner: true,
        desc: 'Remove a sudo user',
        usage: '.delsudo @user|number',
        async run(c) {
            const t = c.mentioned[0] || (String(c.args).replace(/\D/g, '') ? String(c.args).replace(/\D/g, '') + '@s.whatsapp.net' : null);
            if (!t) return c.usage('.delsudo @user|number');
            await removeSudo(t);
            await c.card('✅', 'Sudo removed', [`@${num(t)}`]);
        },
    },
    {
        name: 'banlist',
        category: 'Owner',
        owner: true,
        desc: 'Show banned users',
        usage: '.banlist',
        async run(c) {
            const l = rj('banned.json', []);
            if (!l.length) return c.card('🚫', 'Ban list', ['Nobody is banned']);
            await c.send({
                text: `╭─「 🚫 *ʙᴀɴɴᴇᴅ* 」\n${l.map((j, i) => `│ ${i + 1}. @${num(j)}`).join('\n')}\n╰──────────`,
                mentions: l,
            });
        },
    },
    toggleFile('statusview', 'autoStatus.json', 'enabled', 'Auto status view', "Auto-view contacts' statuses"),
    toggleFile('statuslike', 'autoStatus.json', 'reactOn', 'Auto status like', "Auto-react to contacts' statuses"),
    {
        name: 'recording',
        category: 'Owner',
        owner: true,
        desc: 'Show "recording audio…" when someone messages you',
        usage: '.recording on|off',
        async run(c) {
            const v = flag(c.args);
            if (v === null)
                return c.card('🎙️', 'Fake recording', [
                    `Status: ${extras.get('recording') ? 'ON ✅' : 'OFF ❌'}`,
                    'Usage: .recording on|off',
                ]);
            extras.set('recording', v);
            await c.card(v ? '✅' : '🚫', 'Fake recording', [`Now ${v ? 'ON' : 'OFF'}`]);
        },
    },
    {
        name: 'antiedit',
        category: 'Owner',
        owner: true,
        desc: 'Show the original text of edited messages',
        usage: '.antiedit on|off',
        async run(c) {
            const v = flag(c.args);
            if (v === null)
                return c.card('✏️', 'Anti-edit', [
                    `Status: ${extras.get('antiedit') ? 'ON ✅' : 'OFF ❌'}`,
                    `Send to: ${extras.get('editpath')}`,
                    'Usage: .antiedit on|off',
                ]);
            extras.set('antiedit', v);
            await c.card(v ? '✅' : '🚫', 'Anti-edit', [`Now ${v ? 'ON' : 'OFF'}`]);
        },
    },
    {
        name: 'editpath',
        category: 'Owner',
        owner: true,
        desc: 'Where anti-edit reports go: dm or chat',
        usage: '.editpath dm|chat',
        async run(c) {
            const v = String(c.args).trim().toLowerCase();
            if (!['dm', 'chat'].includes(v))
                return c.card('✏️', 'Edit path', [`Current: ${extras.get('editpath')}`, 'Usage: .editpath dm|chat']);
            extras.set('editpath', v);
            await c.card('✅', 'Edit path', [`Anti-edit reports go to: ${v}`]);
        },
    },
    {
        name: 'anticallmsg',
        category: 'Owner',
        owner: true,
        desc: 'Message sent to people whose call is rejected',
        usage: '.anticallmsg <text>',
        async run(c) {
            if (!c.args)
                return c.card('📵', 'Anticall message', [
                    `Current: ${rj('anticallmsg.json', {}).text || '(default)'}`,
                    'Usage: .anticallmsg <text>',
                ]);
            wj('anticallmsg.json', { text: c.args.trim() });
            await c.card('✅', 'Anticall message', ['Saved']);
        },
    },
    {
        name: 'setwelcome',
        category: 'Admin',
        group: true,
        admin: true,
        desc: 'Set the welcome message',
        usage: '.setwelcome <text>  ({user} {group})',
        async run(c) {
            if (!c.args) return c.usage('.setwelcome Welcome {user} to {group}!');
            await addWelcome(c.chatId, true, c.args);
            await c.card('✅', 'Welcome set', ['Welcome message saved and turned ON']);
        },
    },
    {
        name: 'setgoodbye',
        category: 'Admin',
        group: true,
        admin: true,
        desc: 'Set the goodbye message',
        usage: '.setgoodbye <text>  ({user} {group})',
        async run(c) {
            if (!c.args) return c.usage('.setgoodbye Bye {user}!');
            await addGoodbye(c.chatId, true, c.args);
            await c.card('✅', 'Goodbye set', ['Goodbye message saved and turned ON']);
        },
    },
];
