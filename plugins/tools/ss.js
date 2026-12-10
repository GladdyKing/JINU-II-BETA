const fetch = require('node-fetch');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'ss', alias: ['ssweb', 'screenshot'], category: 'General', use: '.ss <link>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.handleSsCommand(sock, chatId, message, args);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function handleSsCommand(sock, chatId, message, match) {
    if (!match) {
        await sock.sendMessage(
            chatId,
            {
                text: `🖥️ Screenshot tool

Usage:
  *.ss <url>*
  *.ssweb <url>*
  *.screenshot <url>*

Example:
.ss https://google.com
.ssweb https://google.com
.screenshot https://google.com

_📸 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
        return;
    }

    try {
        await sock.presenceSubscribe(chatId);
        await sock.sendPresenceUpdate('composing', chatId);

        const url = match.trim();

        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            await sock.sendMessage(
                chatId,
                {
                    text: `❌ Invalid URL

Please provide a valid link starting with *http://* or *https://*

_📸 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                    ...channelInfo,
                },
                { quoted: message }
            );
            return;
        }

        const apiUrl = `https://api.siputzx.my.id/api/tools/ssweb?url=${encodeURIComponent(url)}&theme=light&device=desktop`;
        const response = await fetch(apiUrl, { headers: { accept: '*/*' } });

        if (!response.ok) {
            throw new Error(`API responded with status: ${response.status}`);
        }

        const imageBuffer = await response.buffer();

        await sock.sendMessage(
            chatId,
            {
                image: imageBuffer,
                caption: `📸 Screenshot captured

Website: ${url}
Device: Desktop
Theme: Light

_🖥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    } catch (error) {
        console.error('❌ Error in ss command:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ Screenshot failed

Failed to capture screenshot.

Possible reasons:
  • Invalid URL
  • Website blocking screenshots
  • Website is down
  • Api service temporarily unavailable

_📸 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
}

const _m = { handleSsCommand };
