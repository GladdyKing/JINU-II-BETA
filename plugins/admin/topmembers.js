const fs = require('fs');
const path = require('path');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'topmembers', category: 'General', use: '.topmembers', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m.topMembers(sock, chatId, isGroup, message);
});

const dataFilePath = path.join(__dirname, '..', '..', 'data', 'messageCount.json');

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

let _counts = null;
const _schedule = require('../../lib/cache').debouncedWriter(dataFilePath, () => _counts, 15000);
function loadMessageCounts() {
    if (_counts) return _counts;
    try {
        _counts = fs.existsSync(dataFilePath) ? JSON.parse(fs.readFileSync(dataFilePath)) : {};
    } catch {
        _counts = {};
    }
    return _counts;
}

function saveMessageCounts(messageCounts) {
    _counts = messageCounts;
    _schedule();
}

function incrementMessageCount(groupId, userId) {
    const messageCounts = loadMessageCounts();

    if (!messageCounts[groupId]) {
        messageCounts[groupId] = {};
    }

    if (!messageCounts[groupId][userId]) {
        messageCounts[groupId][userId] = 0;
    }

    messageCounts[groupId][userId] += 1;

    saveMessageCounts(messageCounts);
}

async function topMembers(sock, chatId, isGroup, message) {
    if (!isGroup) {
        await sock.sendMessage(chatId, {
            text: `❌ Not a group

This command only works in groups.
`,
            ...channelInfo,
            quoted: message,
        });
        return;
    }

    const messageCounts = loadMessageCounts();
    const groupCounts = messageCounts[chatId] || {};

    const sortedMembers = Object.entries(groupCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

    if (sortedMembers.length === 0) {
        await sock.sendMessage(chatId, {
            text: `📉 No data yet

No message activity recorded in this group.
`,
            ...channelInfo,
            quoted: message,
        });
        return;
    }

    let leaderboard = `🏆 Top members
`;

    sortedMembers.forEach(([userId, count], index) => {
        leaderboard += `\n${index + 1}. @${userId.split('@')[0]} — ${count} messages`;
    });

    leaderboard += ``;

    await sock.sendMessage(chatId, {
        text: leaderboard,
        mentions: sortedMembers.map(([userId]) => userId),
        ...channelInfo,
        quoted: message,
    });
}

const _m = { incrementMessageCount, topMembers };

module.exports = Object.assign({}, { incrementMessageCount: _m.incrementMessageCount });
