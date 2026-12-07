// ============================================================================
// 安土城VR ビジュアルテスト（スクリーンショット連続撮影スクリプト）
// ============================================================================

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

console.log('▶ Google Chrome を起動してビジュアルテスト用スクリーンショットを撮影します...');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1280,720',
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

setTimeout(() => {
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
                console.log('✅ Chrome接続成功。撮影シーケンスを開始します。');
                runShotSequence(target.webSocketDebuggerUrl);
            } catch (e) {
                console.error('❌ ターゲット取得エラー:', e);
                cleanup();
                process.exit(1);
            }
        });
    }).on('error', (err) => {
        console.error('❌ Chrome接続失敗:', err);
        cleanup();
        process.exit(1);
    });
}, 1800);

async function runShotSequence(wsUrl) {
    const ws = new WebSocket(wsUrl);
    let msgId = 1;

    function sendCommand(method, params = {}) {
        return new Promise((resolve) => {
            const id = msgId++;
            const handler = (event) => {
                const msg = JSON.parse(event.data);
                if (msg.id === id) {
                    ws.removeEventListener('message', handler);
                    resolve(msg.result);
                }
            };
            ws.addEventListener('message', handler);
            ws.send(JSON.stringify({ id, method, params }));
        });
    }

    function evaluate(expression) {
        return sendCommand('Runtime.evaluate', { expression, returnByValue: true });
    }

    async function captureShot(filename, description) {
        console.log(`📸 撮影中: ${description} -> ${filename}`);
        const res = await sendCommand('Page.captureScreenshot', { format: 'png' });
        if (res && res.data) {
            const buffer = Buffer.from(res.data, 'base64');
            const filePath = path.join(__dirname, filename);
            fs.writeFileSync(filePath, buffer);
            console.log(`   ✅ 保存完了: ${filename} (${(buffer.length / 1024).toFixed(1)} KB)`);
        } else {
            console.error(`   ❌ 撮影失敗: ${filename}`);
        }
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    ws.onopen = async () => {
        await sendCommand('Page.enable');
        await sendCommand('Runtime.enable');

        await sleep(2000);

        // 1. スタート画面（初期ロード時）
        await captureShot('shot_1_start_modal.png', 'スタート画面・解説オーバーレイ');

        // スタートボタンをクリックして城内に入る
        await evaluate(`document.getElementById('btn-start').click();`);
        await sleep(1500);

        // 2. 大手道（昼景）
        await captureShot('shot_2_otemichi_day.png', '① 大手道登城口（昼景）');

        // 3. 本丸御殿前（天主全景）へワープ
        await evaluate(`document.querySelector('[data-loc="honmaru"]').click();`);
        await sleep(1500);
        await captureShot('shot_3_honmaru_day.png', '③ 本丸御殿前・天主全景（昼景）');

        // 4. 天主5階 朱塗り八角堂へワープ
        await evaluate(`document.querySelector('[data-loc="octagonal5f"]').click();`);
        await sleep(1500);
        await captureShot('shot_4_octagonal5f.png', '⑤ 天主5階 朱塗り八角堂（内部）');

        // 5. 天主6階 最上階黄金望楼へワープ
        await evaluate(`document.querySelector('[data-loc="top6f"]').click();`);
        await sleep(1500);
        await captureShot('shot_5_top6f_gold.png', '⑥ 天主6階 黄金望楼回廊（琵琶湖遠望）');

        // 6. 空中鳥瞰へワープ
        await evaluate(`document.querySelector('[data-loc="aerial"]').click();`);
        await sleep(1500);
        await captureShot('shot_6_aerial_view.png', '⑦ 安土山・琵琶湖 空中鳥瞰');

        // 7. 夕暮れ（琵琶湖落照）モードに切り替え
        await evaluate(`document.getElementById('btn-sunset').click();`);
        await sleep(1500);
        await captureShot('shot_7_sunset.png', '夕景モード（琵琶湖落照）');

        // 8. 夜景・盆山（日本初の城郭ライトアップ）モードに切り替え
        await evaluate(`document.getElementById('btn-night').click();`);
        await sleep(1500);
        await captureShot('shot_8_night_bonzan.png', '夜景モード（信長公の盆山ライトアップ）');

        console.log('\n✨ 全8枚のスクリーンショット撮影が完了しました！');
        cleanup();
        process.exit(0);
    };
}
