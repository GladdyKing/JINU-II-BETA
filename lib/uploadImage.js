const axios = require('axios');
const FormData = require('form-data');
const FileType = require('file-type');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function uploadImage(buffer) {
    const ft = await FileType.fromBuffer(buffer).catch(() => null);
    const ext = ft?.ext || 'png';
    const mime = ft?.mime || 'image/png';
    const filename = `upload_${Date.now()}.${ext}`;

    const hosts = [
        [
            'catbox',
            async () => {
                const f = new FormData();
                f.append('reqtype', 'fileupload');
                f.append('fileToUpload', buffer, { filename, contentType: mime });
                const r = await axios.post('https://catbox.moe/user/api.php', f, {
                    headers: { ...f.getHeaders(), 'User-Agent': UA },
                    timeout: 40000,
                    maxBodyLength: Infinity,
                });
                return /^https?:\/\//.test(String(r.data).trim()) ? String(r.data).trim() : null;
            },
        ],
        [
            'uguu',
            async () => {
                const f = new FormData();
                f.append('files[]', buffer, { filename, contentType: mime });
                const r = await axios.post('https://uguu.se/upload', f, {
                    headers: { ...f.getHeaders(), 'User-Agent': UA },
                    timeout: 40000,
                    maxBodyLength: Infinity,
                });
                return r.data?.files?.[0]?.url || null;
            },
        ],
        [
            'qu.ax',
            async () => {
                const f = new FormData();
                f.append('files[]', buffer, { filename, contentType: mime });
                const r = await axios.post('https://qu.ax/upload.php', f, {
                    headers: { ...f.getHeaders(), 'User-Agent': UA },
                    timeout: 40000,
                    maxBodyLength: Infinity,
                });
                return r.data?.success ? r.data.files?.[0]?.url : null;
            },
        ],
        [
            '0x0',
            async () => {
                const f = new FormData();
                f.append('file', buffer, { filename, contentType: mime });
                const r = await axios.post('https://0x0.st', f, {
                    headers: { ...f.getHeaders(), 'User-Agent': UA },
                    timeout: 40000,
                    maxBodyLength: Infinity,
                });
                return /^https?:\/\//.test(String(r.data).trim()) ? String(r.data).trim() : null;
            },
        ],
        [
            'tmpfiles',
            async () => {
                const f = new FormData();
                f.append('file', buffer, { filename, contentType: mime });
                const r = await axios.post('https://tmpfiles.org/api/v1/upload', f, {
                    headers: { ...f.getHeaders(), 'User-Agent': UA },
                    timeout: 40000,
                    maxBodyLength: Infinity,
                });
                const u = r.data?.data?.url;
                return u ? u.replace('tmpfiles.org/', 'tmpfiles.org/dl/') : null;
            },
        ],
    ];

    const errs = [];
    for (const [name, fn] of hosts) {
        try {
            const url = await fn();
            if (url) return url;
            errs.push(`${name}: no url`);
        } catch (e) {
            errs.push(`${name}: ${e.response?.status || e.code || e.message}`);
        }
    }
    console.error('Upload error: all hosts failed →', errs.join(' | '));
    throw new Error('Failed to upload image to any host');
}

module.exports = { uploadImage };
