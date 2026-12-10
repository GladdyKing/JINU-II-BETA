const fs = require('fs');
const path = require('path');

const COMMAND_EMOJIS = {
    menu: '📜',
    help: '📜',
    ping: '🏓',
    alive: '💚',
    owner: '👑',
    settings: '⚙️',
    mode: '🌐',
    update: '🔄',
    song: '🎵',
    play: '🎧',
    spotify: '🟢',
    video: '🎬',
    ytmp4: '📹',
    tiktok: '🎶',
    instagram: '📸',
    ig: '📸',
    facebook: '📘',
    apk: '📦',
    sticker: '🏷️',
    s: '🏷️',
    attp: '✨',
    take: '🪪',
    emojimix: '🧪',
    simage: '🖼️',
    blur: '🌫️',
    removebg: '✂️',
    remini: '🪄',
    crop: '✂️',
    meme: '🤣',
    tts: '🗣️',
    joke: '😂',
    quote: '💭',
    fact: '🧠',
    weather: '🌦️',
    news: '📰',
    lyrics: '🎤',
    '8ball': '🎱',
    trt: '🌍',
    ss: '📷',
    url: '🔗',
    vv: '👁️',
    gpt: '🤖',
    gemini: '♊',
    imagine: '🎨',
    flux: '🖌️',
    sora: '🎞️',
    kick: '🦵',
    ban: '🔨',
    unban: '🕊️',
    promote: '⬆️',
    demote: '⬇️',
    mute: '🔇',
    unmute: '🔊',
    warn: '⚠️',
    warnings: '📋',
    add: '➕',
    delete: '🗑️',
    del: '🗑️',
    clear: '🧹',
    tagall: '📢',
    tag: '🏷️',
    hidetag: '🫥',
    tagnotadmin: '📣',
    admins: '🛡️',
    staff: '🛡️',
    groupinfo: 'ℹ️',
    antilink: '🔗',
    antibadword: '🤬',
    antitag: '🚷',
    antidelete: '👀',
    anticall: '📵',
    welcome: '👋',
    goodbye: '🚪',
    chatbot: '💬',
    resetlink: '🔁',
    hangman: '🪢',
    tictactoe: '⭕',
    trivia: '❓',
    answer: '✅',
    guess: '🔤',
    truth: '🫢',
    dare: '😈',
    flirt: '😘',
    compliment: '💐',
    insult: '😤',
    shayari: '🌹',
    goodnight: '🌙',
    roseday: '🌹',
    character: '🎭',
    wasted: '💀',
    ship: '💞',
    simp: '🥺',
    stupid: '🤪',
    hug: '🤗',
    kiss: '💋',
    pat: '🫶',
    cry: '😭',
    wink: '😉',
    poke: '👉',
    nom: '😋',
    facepalm: '🤦',
    github: '💻',
    git: '💻',
    repo: '💻',
    script: '💻',
    sc: '💻',
};
const RANDOM_POOL = [
    '🔥',
    '⚡',
    '✨',
    '💫',
    '🌟',
    '🚀',
    '🎯',
    '💎',
    '🎉',
    '🌈',
    '🍀',
    '🦋',
    '🌸',
    '🌺',
    '🍉',
    '🍓',
    '🍕',
    '🎸',
    '🎮',
    '🧩',
    '🛸',
    '🪐',
    '🌙',
    '☄️',
    '🦄',
    '🐉',
    '🦅',
    '🐺',
    '🦁',
    '🐼',
    '🎲',
    '🏆',
    '🥇',
    '🎁',
    '💥',
    '🌊',
    '🍭',
    '🧿',
    '🪄',
    '🫡',
];
let lastEmoji = null;

const USER_GROUP_DATA = path.join(__dirname, '../data/userGroupData.json');

function loadAutoReactionState() {
    try {
        if (fs.existsSync(USER_GROUP_DATA)) {
            const data = JSON.parse(fs.readFileSync(USER_GROUP_DATA));
            return data.autoReaction || false;
        }
    } catch (error) {
        console.error('Error loading auto-reaction state:', error);
    }
    return false;
}

function saveAutoReactionState(state) {
    try {
        const data = fs.existsSync(USER_GROUP_DATA) ? JSON.parse(fs.readFileSync(USER_GROUP_DATA)) : { groups: [], chatbot: {} };

        data.autoReaction = state;
        fs.writeFileSync(USER_GROUP_DATA, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Error saving auto-reaction state:', error);
    }
}

let isAutoReactionEnabled = loadAutoReactionState();

function pickEmoji(message) {
    const text = (
        message?.message?.conversation ||
        message?.message?.extendedTextMessage?.text ||
        message?.message?.imageMessage?.caption ||
        message?.message?.videoMessage?.caption ||
        ''
    )
        .trim()
        .toLowerCase();
    const cmd = text.replace(/^\.\s*/, '').split(/\s+/)[0] || '';
    if (COMMAND_EMOJIS[cmd]) return COMMAND_EMOJIS[cmd];
    let e;
    do {
        e = RANDOM_POOL[Math.floor(Math.random() * RANDOM_POOL.length)];
    } while (e === lastEmoji && RANDOM_POOL.length > 1);
    lastEmoji = e;
    return e;
}

async function addCommandReaction(sock, message) {
    try {
        if (!isAutoReactionEnabled || !message?.key?.id) return;

        const emoji = pickEmoji(message);
        await sock.sendMessage(message.key.remoteJid, { react: { text: emoji, key: message.key } });
    } catch (error) {
        console.error('Error adding command reaction:', error);
    }
}

async function handleAreactCommand(sock, chatId, message, isOwner) {
    try {
        if (!isOwner) {
            await sock.sendMessage(chatId, {
                text: `❌ Access denied

This command is restricted to the owner.
`,
                quoted: message,
            });
            return;
        }

        const args = message.message?.conversation?.split(' ') || [];
        const action = args[1]?.toLowerCase();

        if (action === 'on') {
            isAutoReactionEnabled = true;
            saveAutoReactionState(true);
            await sock.sendMessage(chatId, {
                text: `✅ Auto-reaction enabled

Reactions will be automatically applied to commands.
`,
                quoted: message,
            });
        } else if (action === 'off') {
            isAutoReactionEnabled = false;
            saveAutoReactionState(false);
            await sock.sendMessage(chatId, {
                text: `❌ Auto-reaction disabled

Reactions will no longer be automatically applied.
`,
                quoted: message,
            });
        } else {
            const currentState = isAutoReactionEnabled ? 'enabled' : 'disabled';
            await sock.sendMessage(chatId, {
                text: `🔧 Auto-reaction status

Current state: ${currentState}

Use:
.Areact on   → enable
.Areact off  → disable
`,
                quoted: message,
            });
        }
    } catch (error) {
        console.error('Error handling areact command:', error);
        await sock.sendMessage(chatId, { text: '❌ Error controlling auto-reactions', quoted: message });
    }
}

module.exports = { addCommandReaction, handleAreactCommand };
