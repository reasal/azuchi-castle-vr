// ============================================================================
// Chrome DevTools Protocol (CDP) による実ブラウザ自動E2E検証
// ============================================================================

const { spawn } = require('child_process');
const http = require('http');

console.log('▶ Google Chrome をヘッドレスモード & リモートデバッグで起動中...');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--disable-gpu',
    '--no-sandbox',
    '--autoplay-policy=no-user-gesture-required',
    'http://localhost:8081'
]);

let isFinished = false;

function cleanup() {
    if (isFinished) return;
    isFinished = true;
    try {
        chromeProcess.kill();
    } catch (e) {}
}

process.on('exit', cleanup);
process.on('SIGINT', cleanup);

// Chromeが立ち上がるのを待つ
setTimeout(() => {
    // ターゲット一覧を取得
    http.get('http://127.0.0.1:9222/json/list', (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
            try {
                const targets = JSON.parse(data);
                const target = targets.find(t => t.type === 'page') || targets[0];
                if (!target || !target.webSocketDebuggerUrl) {
                    throw new Error('No page target found');
                }
                const wsUrl = target.webSocketDebuggerUrl;
                console.log('✅ Chrome ターゲット接続成功:', target.title || target.url);
                connectCDP(wsUrl);
            } catch (e) {
                console.error('❌ ターゲット取得エラー:', e);
                cleanup();
                process.exit(1);
            }
        });
    }).on('error', (err) => {
        console.error('❌ Chromeデバッグポートへの接続失敗:', err);
        cleanup();
        process.exit(1);
    });
}, 1500);

function connectCDP(wsUrl) {
    const ws = new WebSocket(wsUrl);
    let msgId = 1;
    const errors = [];
    const logs = [];

    ws.onopen = () => {
        console.log('✅ CDP WebSocket 接続確立');
        // Consoleイベント & Runtime例外の監視を有効化
        ws.send(JSON.stringify({ id: msgId++, method: 'Console.enable' }));
        ws.send(JSON.stringify({ id: msgId++, method: 'Runtime.enable' }));
        ws.send(JSON.stringify({ id: msgId++, method: 'Page.enable' }));

        // 3秒間ブラウザの実行を待機してログを収集
        setTimeout(() => {
            // DOM要素の評価
            evaluateInPage(ws, `
                (() => {
                    const canvas = document.getElementById('webgl-canvas');
                    const startBtn = document.getElementById('btn-start');
                    const otemichiBtn = document.querySelector('[data-loc="otemichi"]');
                    const topBar = document.querySelector('.top-bar');
                    return {
                        hasCanvas: !!canvas,
                        canvasWidth: canvas ? canvas.width : 0,
                        canvasHeight: canvas ? canvas.height : 0,
                        hasStartBtn: !!startBtn,
                        hasOtemichiBtn: !!otemichiBtn,
                        titleText: topBar ? topBar.textContent.trim().replace(/\\s+/g, ' ') : ''
                    };
                })()
            `, (domResult) => {
                console.log('\n======================================================================');
                console.log('  🌐 Chrome 実ブラウザE2Eテスト結果');
                console.log('======================================================================');
                console.log('  Canvas存在:', domResult.hasCanvas ? '✅ OK' : '❌ NG');
                console.log('  解像度:', `${domResult.canvasWidth} x ${domResult.canvasHeight}`);
                console.log('  登城開始ボタン存在:', domResult.hasStartBtn ? '✅ OK' : '❌ NG');
                console.log('  大手道ボタン存在:', domResult.hasOtemichiBtn ? '✅ OK' : '❌ NG');
                console.log('  タイトル認識:', domResult.titleText ? `✅ "${domResult.titleText.substring(0, 30)}..."` : '❌ NG');

                console.log('\n  JavaScript例外数:', errors.length);
                if (errors.length > 0) {
                    console.error('  ❌ 検出されたエラー:');
                    errors.forEach(err => console.error('   -', err));
                } else {
                    console.log('  ✅ コンソールエラー・未捕捉例外 0件（完全クリーン）');
                }

                console.log('======================================================================\n');
                cleanup();
                process.exit(errors.length === 0 ? 0 : 1);
            });
        }, 3500);
    };

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.method === 'Runtime.exceptionThrown') {
            errors.push(msg.params.exceptionDetails.text + (msg.params.exceptionDetails.exception ? ': ' + msg.params.exceptionDetails.exception.description : ''));
        }
        if (msg.method === 'Console.messageAdded') {
            if (msg.params.message.level === 'error') {
                errors.push(msg.params.message.text);
            } else {
                logs.push(`[${msg.params.message.level}] ${msg.params.message.text}`);
            }
        }
    };

    ws.onerror = (err) => {
        console.error('WebSocket Error:', err);
    };
}

function evaluateInPage(ws, expression, callback) {
    const id = 999;
    const handler = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id === id) {
            ws.removeEventListener('message', handler);
            callback(msg.result && msg.result.result ? msg.result.result.value : {});
        }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: {
            expression,
            returnByValue: true
        }
    }));
}
