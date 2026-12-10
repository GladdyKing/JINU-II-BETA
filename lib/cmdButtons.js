const settings = require('../settings');

const menu = { id: '.menu', text: '📜 Menu' };
const ping = { id: '.ping', text: '🏓 Ping' };
const alive = { id: '.alive', text: '🟢 Alive' };
const again = (cmd, label) => [{ id: '.' + cmd, text: label }, menu];

module.exports = {
    ping: [menu, alive, { id: '.owner', text: '👑 Owner' }],
    owner: () => [
        { url: settings.repoUrl || 'https://github.com/GladdyKing/JINU-II-BETA', text: '📦 Repo' },
        ...(global.channelLink ? [{ url: global.channelLink, text: '📢 Channel' }] : []),
        menu,
    ],
    joke: again('joke', '😂 Another Joke'),
    fact: again('fact', '🧠 Another Fact'),
    quote: again('quote', '💬 Another Quote'),
    meme: again('meme', '🤣 Another Meme'),
    flirt: again('flirt', '😏 Another One'),
    shayari: again('shayari', '🌹 Another Shayari'),
    goodnight: again('goodnight', '🌙 Another One'),
    roseday: again('roseday', '🌹 Another One'),
    truth: [{ id: '.truth', text: '🧠 Truth' }, { id: '.dare', text: '🔥 Dare' }, menu],
    dare: [{ id: '.truth', text: '🧠 Truth' }, { id: '.dare', text: '🔥 Dare' }, menu],
};
