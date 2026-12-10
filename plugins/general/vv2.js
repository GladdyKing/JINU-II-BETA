const { fetchQuotedMedia, buildPayload } = require('../../lib/viewOnce');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'vv2', category: 'General', use: '.vv2', hidden: true, filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message, senderId);
});

function dmJid(message, senderId) {
    let jid = senderId || message.key.participant || message.key.remoteJid || '';
    if (String(jid).endsWith('@g.us')) jid = message.key.participant || '';
    return String(jid).replace(/:\d+@/, '@');
}

async function vv2Command(sock, chatId, message, senderId) {
    const fail = (text) => sock.sendMessage(chatId, { text }, { quoted: message });
    try {
        const res = await fetchQuotedMedia(sock, chatId, message);
        if (res.error === 'noquote') return fail('🗑️ Reply to a *view-once* message.\nIt will be sent to your DM.');
        if (res.error === 'nomedia') return fail('❌ That message has no image, video or voice note to unlock.');
        if (res.error) return fail('⚠️ Could not download it — the media has expired.');

        const dest = dmJid(message, senderId);
        if (!dest || dest.endsWith('@g.us') || dest.endsWith('@broadcast')) return fail('❌ Could not find your DM.');

        await sock.sendMessage(dest, buildPayload(res, res.node.caption || ''));
        if (dest !== chatId) await sock.sendMessage(chatId, { text: '✅ Sent to your DM.' }, { quoted: message });
    } catch (error) {
        console.error('[vv2]', error?.message || error);
        await fail('❌ Error processing view-once message: ' + (error.message || 'Unknown error'));
    }
}

const _m = vv2Command;
