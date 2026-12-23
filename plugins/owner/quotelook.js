const fs = require('fs');
const path = require('path');
const settings = require('../../settings');

const FILE = path.join(__dirname, '..', '..', 'data', 'botsettings.json');
function save(key, value) {
    let cur = {};
    try {
        cur = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } catch {}
    cur[key] = value;
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(cur, null, 2));
    settings[key] = value;
}

const LOOKS = {
    profile: 'contact card with the linked account profile picture + verified tick (default)',
    text: 'plain text-only quote, no avatar/thumbnail',
    order: 'shop-order bubble with thumbnail',
    contact: 'business contact card, rotating aura names',
    location: 'map-pin bubble with thumbnail',
};

module.exports = [
    {
        name: 'quotelook',
        aliases: ['vcardlook', 'quotestyle'],
        category: 'Owner',
        owner: true,
        desc: 'Change the card shown above every bot reply',
        usage: '.quotelook profile|text|order|contact|location',
        async run(c) {
            const v = (c.argv[0] || '').toLowerCase();
            if (!LOOKS[v])
                return c.card('🎴', 'Quote look', [
                    `Current: *${settings.quoteLook || 'profile'}*`,
                    '',
                    ...Object.entries(LOOKS).map(([k, d]) => `• .quotelook ${k} — ${d}`),
                    '',
                    'Header: .quoteheader status|clean',
                ]);
            save('quoteLook', v);
            await c.card('✅', 'Quote look', [`Now using: *${v}*`, 'Send any command to see it.']);
        },
    },
    {
        name: 'quoteheader',
        category: 'Owner',
        owner: true,
        desc: 'Choose the header shown on the quote card',
        usage: '.quoteheader bot|clean|status',
        async run(c) {
            const v = (c.argv[0] || '').toLowerCase();
            if (!['bot', 'status', 'clean'].includes(v))
                return c.card('🎴', 'Quote header', [
                    `Current: *${settings.quoteHeader || 'bot'}*`,
                    '• .quoteheader bot — bot name only, no tick, no Status (default)',
                    '• .quoteheader clean — "WhatsApp ✓" without Status',
                    '• .quoteheader status — "WhatsApp ✓ • Status"',
                ]);
            save('quoteHeader', v);
            await c.card('✅', 'Quote header', [`Now using: *${v}*`]);
        },
    },
];
