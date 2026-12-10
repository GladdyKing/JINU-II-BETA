const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

const C = {
    violet: chalk.hex('#a855f7'),
    pink: chalk.hex('#ec4899'),
    cyan: chalk.hex('#22d3ee'),
    mint: chalk.hex('#34d399'),
    gold: chalk.hex('#fbbf24'),
    red: chalk.hex('#f87171'),
    dim: chalk.hex('#6b7280'),
    text: chalk.hex('#e5e7eb'),
};

const time = () => new Date().toLocaleTimeString('en-GB', { hour12: false, timeZone: 'Africa/Harare' });
const stamp = () => C.dim(time());

const gradient = (text, from, to) => {
    const a = from.match(/\w\w/g).map((h) => parseInt(h, 16));
    const b = to.match(/\w\w/g).map((h) => parseInt(h, 16));
    const n = Math.max(text.length - 1, 1);
    return [...text]
        .map((ch, i) => {
            const c = a.map((v, k) => Math.round(v + (b[k] - v) * (i / n)));
            return chalk.rgb(c[0], c[1], c[2])(ch);
        })
        .join('');
};

let cardOpen = false;
const closeCard = () => {
    if (cardOpen) {
        console.log(C.dim('  ╰─'));
        cardOpen = false;
    }
};

const line = (icon, text) => {
    closeCard();
    console.log(`  ${C.violet('◈')} ${stamp()}  ${icon}  ${text}`);
};

const info = (msg) => line('📡', C.cyan(msg));
const ok = (msg) => line('✅', C.mint(msg));
const warn = (msg) => line('⚠️ ', C.gold(msg));
const fail = (msg) => line('❌', C.red(msg));

const countJs = (dir) => {
    try {
        return fs.readdirSync(path.join(__dirname, '..', dir)).filter((f) => f.endsWith('.js')).length;
    } catch {
        return 0;
    }
};

function stage(emoji, label, text) {
    closeCard();
    console.log(`  ${C.violet('◈')} ${stamp()}  ${emoji}  ${C.text(label.padEnd(13))} ${C.dim('››')} ${C.cyan(text)}`);
}

const ART = [
    '     ██╗██╗███╗   ██╗██╗   ██╗      ██╗██╗',
    '     ██║██║████╗  ██║██║   ██║      ██║██║',
    '     ██║██║██╔██╗ ██║██║   ██║█████╗██║██║',
    '██   ██║██║██║╚██╗██║██║   ██║╚════╝██║██║',
    '╚█████╔╝██║██║ ╚████║╚██████╔╝      ██║██║',
    ' ╚════╝ ╚═╝╚═╝  ╚═══╝ ╚═════╝       ╚═╝╚═╝',
];

function boot(version) {
    console.log('');
    ART.forEach((row, i) => console.log('  ' + gradient(row, i % 2 ? 'ec4899' : 'a855f7', '22d3ee')));
    console.log('  ' + gradient('▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄▀▄', 'a855f7', '22d3ee'));
    console.log(
        `  ${C.pink.bold('B E T A')}  ${C.dim('·')}  ${C.text('v' + version)}  ${C.dim('·')}  ${C.cyan('aura online')}  ${C.dim('·')}  ${C.dim('by Gladdy king')}`
    );
    console.log('');
}

function connected({ user }) {
    const name = user?.name || 'JINU-II BETA';
    const num = maskNumber(
        String(user?.id || '')
            .split(':')[0]
            .split('@')[0]
    );
    stage('🔗', 'Linked', `${name} ${C.dim('(' + num + ')')}`);
}

function ready({ cmds, ramMb, mode }) {
    closeCard();
    const W = 34;
    const row = (t) => {
        const pad = W - [...t].length;
        const l = Math.floor(pad / 2);
        return ' '.repeat(l) + t + ' '.repeat(pad - l);
    };
    console.log('');
    console.log('  ' + gradient('╭' + '─'.repeat(W) + '╮', 'a855f7', '22d3ee'));
    console.log('  ' + C.violet('│') + C.mint.bold(row('✦  AURA ACTIVE  ✦')) + C.cyan('│'));
    console.log('  ' + C.violet('│') + C.text(row(`${cmds} cmds · ${ramMb} MB · ${mode}`)) + C.cyan('│'));
    console.log('  ' + gradient('╰' + '─'.repeat(W) + '╯', 'ec4899', '22d3ee'));
    console.log('');
}

const SKIP = new Set(['protocolMessage', 'senderKeyDistributionMessage', 'messageContextInfo', 'messageHistoryBundle']);

function maskNumber(n) {
    n = String(n || '');
    return n.length <= 3 ? n : n.slice(0, 3) + '*'.repeat(n.length - 3);
}

const groupCache = new Map();
async function groupName(sock, jid) {
    if (groupCache.has(jid)) return groupCache.get(jid);
    try {
        const meta = await Promise.race([
            sock.groupMetadata(jid),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 1500)),
        ]);
        groupCache.set(jid, meta.subject);
        return meta.subject;
    } catch {
        return null;
    }
}

function extractText(m) {
    return (
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage?.caption ||
        m.videoMessage?.caption ||
        m.documentWithCaptionMessage?.message?.documentMessage?.caption ||
        ''
    );
}

const commandOf = (mek) => {
    const t = String(extractText(mek?.message || {}))
        .replace(/\s+/g, ' ')
        .trim();
    return t.startsWith('.') ? t : null;
};

async function incoming(sock, mek) {
    try {
        const m = mek.message;
        if (!m) return false;
        const jid = mek.key.remoteJid || '';
        if (jid === 'status@broadcast') return false;
        const kind = Object.keys(m)[0];
        if (SKIP.has(kind)) return false;

        const isGroup = jid.endsWith('@g.us');
        const senderJid = mek.key.fromMe ? sock.user?.id || '' : mek.key.participant || jid;
        const number = String(senderJid).split('@')[0].split(':')[0];
        const cmd = commandOf(mek);

        closeCard();
        const who = mek.key.fromMe ? `you ${C.dim('(' + maskNumber(number) + ')')}` : maskNumber(number);
        console.log('');
        console.log(`  ${C.violet('╭─')} ${C.pink('✉')}  ${C.text.bold('incoming')} ${C.dim('· ' + time())}`);
        console.log(`  ${C.violet('│')} ${C.dim('from')}  ${C.text(who)}`);
        if (isGroup) {
            const g = groupCache.get(jid) || (groupName(sock, jid), null);
            console.log(`  ${C.violet('│')} ${C.dim('chat')}  ${C.text(g || 'group')}`);
        }
        console.log(`  ${C.violet('│')} ${C.dim('type')}  ${C.text(kind.replace('Message', ''))}`);
        if (cmd) console.log(`  ${C.violet('│')} ${C.dim('cmd ')}  ${C.gold.bold(cmd.length > 60 ? cmd.slice(0, 60) + '…' : cmd)}`);
        if (cmd) cardOpen = true;
        else console.log(C.violet('  ╰─'));
        return true;
    } catch {
        return false;
    }
}

const executed = () => {
    if (cardOpen) console.log(`  ${C.violet('├')} ${C.mint('✔ executed')}`);
};
const failed = (why) => {
    console.log(`  ${C.violet('╰')} ${C.red('✖ failed' + (why ? ' · ' + why : ''))}`);
    cardOpen = false;
};
const responseSent = () => {
    if (cardOpen) {
        console.log(`  ${C.violet('╰')} ${C.cyan('➤ reply sent')}`);
        cardOpen = false;
    }
};

module.exports = { boot, stage, ready, info, ok, warn, fail, connected, incoming, executed, failed, responseSent, commandOf, stamp };
