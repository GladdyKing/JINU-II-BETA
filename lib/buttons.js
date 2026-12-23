const { generateWAMessageFromContent, prepareWAMessageMedia, proto } = require('./baileys');
const settings = require('../settings');

const KEEP = '\u2063';
const clean = (t) => String(t).replace(new RegExp(KEEP, 'g'), '');

function amonFn() {
    try {
        const m = require('amon_btn');
        return m.sendButtons || (m.default && m.default.sendButtons) || (typeof m === 'function' ? m : null);
    } catch {
        return null;
    }
}

const quoteFor = (quoted, chatId, sock) => (settings.fakeQuote === false ? quoted : require('./fakeQuote').fakeQuote(chatId, sock?.user?.id, sock?.__ownerPfp));
const mediaOf = (image) => (typeof image === 'string' ? { url: image } : image);

const toNative = (b) =>
    b.url
        ? { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: b.text, url: b.url, merchant_url: b.url }) }
        : { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: b.text, id: b.id }) };

const strategies = {
    async amon(sock, chatId, o, quoted) {
        const fn = amonFn();
        if (!fn) throw new Error('amon_btn not installed or has no sendButtons');
        const payload = { text: clean(o.text), footer: o.footer, buttons: o.buttons.map(toNative), mentions: o.mentions };
        if (o.image) payload.image = mediaOf(o.image);
        const res = await fn(sock, chatId, payload, { quoted: quoteFor(quoted, chatId, sock) });
        console.log('[buttons] amon_btn returned:', res?.key?.id ? 'message ' + res.key.id : typeof res);
        return res;
    },

    async native(sock, chatId, o, quoted) {
        const body = {
            footer: o.footer,
            mentions: o.mentions,
            interactiveButtons: o.buttons.map(toNative),
            ...(o.image ? { image: mediaOf(o.image), caption: o.text } : { text: o.text }),
        };
        return sock.sendMessage(chatId, body, { quoted: quoteFor(quoted, chatId, sock) });
    },

    async relay(sock, chatId, o, quoted) {
        const isGroup = String(chatId).endsWith('@g.us');
        let header = { title: '', subtitle: '', hasMediaAttachment: false };
        if (o.image) {
            const media = await prepareWAMessageMedia({ image: mediaOf(o.image) }, { upload: sock.waUploadToServer });
            header = { title: '', subtitle: '', hasMediaAttachment: true, imageMessage: media.imageMessage };
        }
        const content = {
            viewOnceMessage: {
                message: {
                    messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
                    interactiveMessage: proto.Message.InteractiveMessage.create({
                        header,
                        body: { text: clean(o.text) },
                        footer: { text: o.footer },
                        contextInfo: o.mentions.length ? { mentionedJid: o.mentions } : undefined,
                        nativeFlowMessage: { buttons: o.buttons.map(toNative), messageParamsJson: '' },
                    }),
                },
            },
        };
        const msg = generateWAMessageFromContent(chatId, content, { quoted: quoteFor(quoted, chatId, sock), userJid: sock.user?.id });
        const nodes = [
            {
                tag: 'biz',
                attrs: {},
                content: [
                    {
                        tag: 'interactive',
                        attrs: { type: 'native_flow', v: '1' },
                        content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }],
                    },
                ],
            },
        ];
        if (!isGroup) nodes.push({ tag: 'bot', attrs: { biz_bot: '1' } });
        await sock.relayMessage(chatId, msg.message, { messageId: msg.key.id, additionalNodes: nodes });
        return msg;
    },
};

async function sendButtons(
    sock,
    chatId,
    { text, footer = '', image = null, buttons = [], mentions = [], mode, split = false, splitText } = {},
    quoted = undefined
) {
    const plain = (extra = '', body = text, withImage = true) =>
        image && withImage
            ? sock.sendMessage(chatId, { image: mediaOf(image), caption: body + extra, mentions }, { quoted })
            : sock.sendMessage(chatId, { text: body + extra, mentions }, { quoted });
    if (!buttons.length) return plain();

    const pref = settings.buttonMode || 'native';
    const order = pref === 'auto' ? ['amon', 'relay', 'native'] : [pref];
    const hint = '\n\n' + buttons.map((b) => `➤ ${b.text}: *${b.url || b.id}*`).join('\n');

    const run = async (o) => {
        for (const name of order) {
            try {
                const res = await strategies[name](sock, chatId, o, quoted);
                console.log(`[buttons] sent via ${name}`);
                return { ok: true, res };
            } catch (e) {
                console.log(`[buttons] ${name} failed:`, e?.message || e);
            }
        }
        return { ok: false };
    };

    if (mode) return strategies[mode](sock, chatId, { text, footer, image, buttons, mentions }, quoted);

    if (split) {
        const first = await plain();
        const o2 = { text: splitText || '\u2063👇 *ᴛᴀᴘ ᴀ ʙᴜᴛᴛᴏɴ*', footer, image: null, buttons, mentions: [] };
        const sent = await run(o2);
        if (!sent.ok) await sock.sendMessage(chatId, { text: o2.text + hint }, { quoted });
        return first;
    }

    let sent = await run({ text, footer, image, buttons, mentions });
    if (!sent.ok && image) sent = await run({ text, footer, image: null, buttons, mentions });
    return sent.ok ? sent.res : plain(hint, text, false);
}

module.exports = { sendButtons, defaultButtons: () => [] };
