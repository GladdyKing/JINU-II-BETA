const { readJSON } = require('./cache');

function isBanned(userId) {
    const list = readJSON('./data/banned.json', []);
    return Array.isArray(list) && list.includes(userId);
}

module.exports = { isBanned };
