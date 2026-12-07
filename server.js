// 安土城VR (Azuchi Castle VR) - Local Server
// Node.js 標準モジュールのみで動作（npm install 不要）

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_PORT = parseInt(process.env.PORT, 10) || 8081;
const PUBLIC_DIR = __dirname;

const MIME_TYPES = {
    '.html': 'text/html; charset=UTF-8',
    '.js': 'application/javascript; charset=UTF-8',
    '.css': 'text/css; charset=UTF-8',
    '.json': 'application/json; charset=UTF-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.bin': 'application/octet-stream',
};

function getLocalIpAddresses() {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                addresses.push(iface.address);
            }
        }
    }
    return addresses;
}

const server = http.createServer((req, res) => {
    let reqUrl = req.url.split('?')[0];
    let filePath = path.join(PUBLIC_DIR, reqUrl === '/' ? 'index.html' : reqUrl);
    const ext = path.extname(filePath).toLowerCase();

    // 安全対策（パストラバーサル防止）
    if (!filePath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=UTF-8' });
        res.end('403 Forbidden');
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=UTF-8' });
            res.end('404 Not Found');
            return;
        }

        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, {
            'Content-Type': mime,
            'Cache-Control': 'no-cache',
            'Access-Control-Allow-Origin': '*'
        });

        const stream = fs.createReadStream(filePath);
        stream.pipe(res);
    });
});

function startServer(port) {
    server.listen(port, '0.0.0.0', () => {
        const ips = getLocalIpAddresses();
        console.log('================================================================');
        console.log('  🏯 幻の名城 蘇る安土城 VR (Azuchi Castle VR) サーバー起動中');
        console.log('================================================================');
        console.log(`\n【PCブラウザで体験する場合】`);
        console.log(`  👉 http://localhost:${port}`);
        console.log(`  👉 http://127.0.0.1:${port}`);
        
        if (ips.length > 0) {
            console.log(`\n【同一Wi-Fi内のスマホ・Meta Quest・PICO等からアクセスする場合】`);
            ips.forEach(ip => {
                console.log(`  👉 http://${ip}:${port}`);
            });
            console.log(`\n※ Meta Quest / VRゴーグルのブラウザで完全なWebXR (没入VR) を使うヒント:`);
            console.log(`   1. PCとQuestをUSB接続し、PC側で以下のコマンドを実行すると Quest内から`);
            console.log(`      「http://localhost:${port}」で直接開けてセキュア制限なくVRモードが動きます:`);
            console.log(`      adb reverse tcp:${port} tcp:${port}`);
            console.log(`   2. またはQuest内ブラウザのURL欄に「chrome://flags」と入力し、`);
            console.log(`      「Insecure origins treated as secure」に「http://${ips[0]}:${port}」を追加して再起動してください。`);
        }
        console.log('================================================================\n');
    }).on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`ポート ${port} は使用中のため、${port + 1} で再試行します...`);
            startServer(port + 1);
        } else {
            console.error('サーバー起動エラー:', err);
        }
    });
}

startServer(DEFAULT_PORT);
