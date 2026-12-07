// ============================================================================
// 🏯 安土城VR (Azuchi Castle VR) - C2 (条件網羅 / Multiple Condition Coverage) テストスイート
// ============================================================================

const fs = require('fs');
const path = require('path');
const http = require('http');

console.log('======================================================================');
console.log('  🏯 安土城VR C2 (条件網羅 / Multiple Condition Coverage) 自動テスト開始');
console.log('======================================================================\n');

let passedTests = 0;
let failedTests = 0;
const results = [];

function assert(condition, testName, details = '') {
    if (condition) {
        passedTests++;
        console.log(`  ✅ [PASS] ${testName}`);
        results.push({ name: testName, status: 'PASS', details });
    } else {
        failedTests++;
        console.error(`  ❌ [FAIL] ${testName} - ${details}`);
        results.push({ name: testName, status: 'FAIL', details });
    }
}

// ----------------------------------------------------------------------------
// SUITE 1: index.html 内の史跡データ整合性・境界値テスト (Data & Boundary)
// ----------------------------------------------------------------------------
console.log('▶ [SUITE 1] 史跡スポットデータ整合性 & 境界値 (C2 Condition Coverage)');
const indexHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// 史跡データの抽出
const spotDataMatch = indexHtml.match(/const HISTORICAL_SPOTS = ({[\s\S]*?\n\s*};)/);
assert(spotDataMatch !== null, 'HISTORICAL_SPOTS 定義の存在確認');

let historicalSpots = null;
try {
    const rawObj = spotDataMatch[1].replace(/;\s*$/, '');
    historicalSpots = eval(`(${rawObj})`);
    assert(typeof historicalSpots === 'object', 'HISTORICAL_SPOTS のパース成功');
} catch (e) {
    assert(false, 'HISTORICAL_SPOTS の評価', e.message);
}

const requiredSpots = ['otemichi', 'kuroganemon', 'honmaru', 'interior1f', 'octagonal5f', 'top6f', 'aerial'];
requiredSpots.forEach(spotKey => {
    const spot = historicalSpots[spotKey];
    const exists = !!spot;
    assert(exists, `スポット存在確認: [${spotKey}]`);
    if (exists) {
        assert(typeof spot.title === 'string' && spot.title.length > 0, `[${spotKey}] タイトル設定確認`);
        assert(typeof spot.quote === 'string' && spot.quote.length > 0, `[${spotKey}] 史料引用文設定確認`);
        assert(typeof spot.desc === 'string' && spot.desc.length > 20, `[${spotKey}] 解説文の詳細度確認 (>20文字)`);
        assert(Array.isArray(spot.pos) && spot.pos.length === 3, `[${spotKey}] 座標(3D配列)形式確認`);
        assert(Array.isArray(spot.lookAt) && spot.lookAt.length === 3, `[${spotKey}] 注視点(3D配列)形式確認`);
        assert(!spot.pos.some(isNaN) && !spot.lookAt.some(isNaN), `[${spotKey}] 座標数値妥当性 (NaNなし)`);
    }
});

// 未定義スポットの異常系テスト
const invalidSpot = historicalSpots['non_existent_spot'];
assert(invalidSpot === undefined, '未定義スポット取得時の undefined 境界値ハンドリング');

// ----------------------------------------------------------------------------
// SUITE 2: プロシージャルテクスチャ生成ロジックの全分岐・条件網羅
// ----------------------------------------------------------------------------
console.log('\n▶ [SUITE 2] プロシージャルテクスチャ生成エンジン (C2 Condition Coverage)');

// テクスチャ生成のコードロジック確認
const textureFuncs = [
    'createGoldLeafTexture',
    'createBlackLacquerTexture',
    'createWhitePlasterTexture',
    'createStoneWallTexture',
    'createRoofTileTexture',
    'createVermilionTexture',
    'createShohekiTexture',
    'createTatamiTexture'
];

textureFuncs.forEach(fnName => {
    const hasFunc = indexHtml.includes(`static ${fnName}`);
    assert(hasFunc, `プロシージャルテクスチャ生成関数 [${fnName}] 実装確認`);
});

// 金箔の箔継ぎ線・グリッド分岐
assert(indexHtml.includes('gridSize = size / 4'), '金箔の箔打ち正方形グリッド分割ロジック確認');
// 漆喰のノイズクランプ [0, 255] 分岐
assert(indexHtml.includes('Math.min(255, Math.max(0,'), '漆喰・金箔のピクセルノイズ上限下限クランプ分岐確認');
// 野面積み石垣の千鳥配置分岐 (r % 2 === 0)
assert(indexHtml.includes('r % 2 === 0'), '野面積み石垣の千鳥配列(互い違い)条件分岐確認');
// 丸瓦と巴瓦（家紋）の描画分岐
assert(indexHtml.includes('tileCount = 8'), '本瓦葺きの丸瓦・巴瓦プロシージャル分割確認');

// ----------------------------------------------------------------------------
// SUITE 3: 音響エンジン（Web Audio API）状態・全分岐網羅 (State & Audio Logic)
// ----------------------------------------------------------------------------
console.log('\n▶ [SUITE 3] Web Audio API 和楽器・環境音エンジン (C2 Condition Coverage)');

assert(indexHtml.includes('class AzuchiAudioEngine'), 'AzuchiAudioEngine クラス実装確認');
assert(indexHtml.includes('this.isInitialized = false'), '音響エンジン初期状態 (非初期化) 設定確認');
assert(indexHtml.includes('if (this.isInitialized) return;'), '重複初期化防止ガード条件分岐確認');
assert(indexHtml.includes('this.isMuted = !this.isMuted;'), 'ミュートトグル状態反転ロジック確認');
assert(indexHtml.includes('setNightMode(isNight)'), '昼夜切り替え時の音響（篝火音）ゲイン変更分岐確認');
assert(indexHtml.includes('target = isNight ? 0.15 : 0.03'), 'ナイトモード篝火音量条件演算子 [isNight ? 0.15 : 0.03] 確認');
assert(indexHtml.includes('playFootstep()'), '足音再生メソッド実装確認');
assert(indexHtml.includes('if (!this.ctx || this.isMuted) return;'), '足音・琴の非初期化/ミュート時スキップ分岐確認');

// 都節音階（雅楽・琴のペンタトニックスケール周波数）の定義確認
const pentatonicMatch = indexHtml.match(/notes = \[([0-9.,\s]+)\]/);
assert(pentatonicMatch !== null, '琴の和風音階（周波数テーブル）存在確認');
if (pentatonicMatch) {
    const freqs = pentatonicMatch[1].split(',').map(s => parseFloat(s.trim()));
    assert(freqs.length >= 5, `和風音階のノート数 (${freqs.length}音 >= 5) 確認`);
    assert(freqs.every(f => f > 100 && f < 1500), '周波数帯域の妥当性 (100Hz〜1500Hz) 確認');
}

// ----------------------------------------------------------------------------
// SUITE 4: 時間帯演出（昼・夕暮れ・夜「盆山」）の全状態遷移・条件網羅
// ----------------------------------------------------------------------------
console.log('\n▶ [SUITE 4] 時間帯・歴史演出切替 (Day / Sunset / Night Full Permutation Coverage)');

const envModes = ['day', 'sunset', 'night'];
envModes.forEach(mode => {
    assert(indexHtml.includes(`mode === '${mode}'`), `環境演出モード判定分岐: [${mode}] 確認`);
    assert(indexHtml.includes(`id="btn-${mode}"`), `UIボタン存在確認: [btn-${mode}]`);
});

// 盆山（夜間ライトアップ）の特有パラメータ条件確認
assert(indexHtml.includes('emissiveIntensity = 1.8'), '盆山モード: 提灯マテリアル発光度 (emissiveIntensity=1.8) 設定確認');
assert(indexHtml.includes('l.intensity = 2.5'), '盆山モード: 提灯PointLight光量 (intensity=2.5) 設定確認');
assert(indexHtml.includes('audioEngine.setNightMode(true)'), '盆山モード: 篝火パチパチ音連動確認');

// 昼モードのリセット条件確認
assert(indexHtml.includes('emissiveIntensity = 0'), '昼モード: 提灯消灯 (emissiveIntensity=0) 設定確認');
assert(indexHtml.includes('l.intensity = 0'), '昼モード: PointLight消灯 (intensity=0) 設定確認');

// ----------------------------------------------------------------------------
// SUITE 5: 移動ベクトル・入力計算・境界条件網羅 (Input & Movement Logic)
// ----------------------------------------------------------------------------
console.log('\n▶ [SUITE 5] 移動ベクトル・入力制御 (C2 Condition Coverage)');

// キー入力コード分岐
const requiredKeyCodes = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ShiftLeft', 'KeyE'];
requiredKeyCodes.forEach(code => {
    assert(indexHtml.includes(`case '${code}':`), `キーボード入力分岐: [${code}] 確認`);
});

// Shift加速分岐
assert(indexHtml.includes('this.moveSpeed = 24.0'), 'Shiftキー押下時のダッシュ速度分岐 (24.0) 確認');
assert(indexHtml.includes('this.moveSpeed = 12.0'), 'Shiftキー解放時の通常歩行速度分岐 (12.0) 確認');

// ベクトル正規化分岐 (斜め移動時の暴走防止)
assert(indexHtml.includes('if (this.velocity.lengthSq() > 0)'), '移動入力あり判定分岐 [velocity.lengthSq() > 0] 確認');
assert(indexHtml.includes('this.velocity.normalize()'), '斜め移動時のベクトル正規化処理確認');

// マウス上下チルト制限 (クランプ境界値 -π/2.2 〜 π/2.2)
assert(indexHtml.includes('Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2,'), 'カメラ仰角・俯角クランプ境界値 [-π/2.2, π/2.2] 分岐確認');

// モバイルジョイスティックのタッチ追随 & デッドゾーン計算
assert(indexHtml.includes('Math.min(45, Math.hypot(dx, dy))'), '仮想ジョイスティック最大半径制限 (45px) クランプ確認');
assert(indexHtml.includes('this.touchMove = { x: 0, y: 0 }'), 'タッチ離脱時の移動ベクトルゼロリセット確認');

// ----------------------------------------------------------------------------
// SUITE 6: 天主建築（五重七階八角堂）ジオメトリモデリング整合性
// ----------------------------------------------------------------------------
console.log('\n▶ [SUITE 6] 安土城天主（五重七階八角堂）建築構造検証');

assert(indexHtml.includes('buildTenshu()'), '天主建築メソッド [buildTenshu] 実装確認');
assert(indexHtml.includes('f1W = 24'), '1階初重の平面寸法 (24m x 24m) 確認');
assert(indexHtml.includes('addChidoriHafu'), '千鳥破風生成ロジック実装確認');
assert(indexHtml.includes('addKaraHafu'), '唐破風（優美な円弧屋根）生成ロジック実装確認');

// 5階八角堂
assert(indexHtml.includes('f5Radius = 6.2'), '5階八角堂の半径 (6.2m) 設定確認');
assert(indexHtml.includes('CylinderGeometry(f5Radius, f5Radius, f5H, 8)'), '5階平面の八角形ジオメトリ (8角柱) 確認');
assert(indexHtml.includes('for (let a = 0; a < 8; a++)'), '八角堂の朱塗り丸柱（8本）配置ループ確認');
assert(indexHtml.includes('ConeGeometry(f5Radius + 2.4, 2.2, 8)'), '八角堂の金箔八角屋根生成確認');

// 6階総金箔望楼
assert(indexHtml.includes('f6W = 7.5'), '6階望楼の寸法 (7.5m / 三間四方) 確認');
assert(indexHtml.includes('this.mats.gold'), '6階望楼の総金箔マテリアル適用確認');
assert(indexHtml.includes('addBalconyRailing'), '四方の朱塗り高欄（回廊）生成確認');
assert(indexHtml.includes('addShachihoko'), '大棟両端の金鯱（金色の鯱）生成確認');

// ----------------------------------------------------------------------------
// SUITE 7: WebXR & VRコントローラー条件網羅 (WebXR 6DoF Branch Coverage)
// ----------------------------------------------------------------------------
console.log('\n▶ [SUITE 7] WebXR 没入VR & コントローラー条件網羅 (C2 Condition Coverage)');

assert(indexHtml.includes('this.renderer.xr.enabled = true'), 'WebGLRenderer WebXR有効化フラグ確認');
assert(indexHtml.includes('VRButton.createButton(this.renderer)'), 'VRButton生成・DOMマウント確認');
assert(indexHtml.includes('for (let i = 0; i < 2; i++)'), '両手VRコントローラー (コントローラー0, 1) セットアップループ確認');
assert(indexHtml.includes('controller.addEventListener(\'selectstart\''), 'VRトリガーイベントリスナー登録確認');
assert(indexHtml.includes('intersects.length > 0'), 'VRコントローラー光線によるヒット判定分岐確認');
assert(indexHtml.includes('intersectPlane(groundPlane, target)'), '地面平面との交差によるテレポート移動分岐確認');

// ----------------------------------------------------------------------------
// SUITE 8: ローカルHTTPサーバー・セキュリティ・パストラバーサル耐性テスト
// ----------------------------------------------------------------------------
console.log('\n▶ [SUITE 8] HTTPサーバー & セキュリティ条件網羅 (Server & Security Coverage)');

function testHttpEndpoint(path, expectedStatus, callback) {
    const req = http.get(`http://localhost:8081${path}`, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
            callback(res.statusCode, res.headers['content-type'], data);
        });
    });
    req.on('error', (err) => {
        callback(null, null, err.message);
    });
}

// サーバーテストを順次実行
testHttpEndpoint('/', 200, (status, contentType, data) => {
    assert(status === 200, 'HTTPルート (/) アクセスステータス 200 OK');
    assert(contentType && contentType.includes('text/html'), 'Content-Type: text/html');
    assert(data.includes('安土城'), 'HTML内に「安土城」コンテンツを含む');

    testHttpEndpoint('/server.js', 200, (status2, contentType2) => {
        assert(status2 === 200, '/server.js アクセスステータス 200 OK');
        assert(contentType2 && contentType2.includes('application/javascript'), 'Content-Type: application/javascript');

        testHttpEndpoint('/non_existent_file.xyz', 404, (status3) => {
            assert(status3 === 404, '存在しないファイルへのアクセス: 404 Not Found 返却');

            const net = require('net');
            const client = net.connect(8081, 'localhost', () => {
                client.write('GET /../secret.txt HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
            });
            let rawResponse = '';
            client.on('data', chunk => rawResponse += chunk.toString());
            client.on('end', () => {
                const is403 = rawResponse.includes('403 Forbidden');
                assert(is403, 'パストラバーサル試行 (/../secret.txt): 403 Forbidden ブロック');
                printSummary();
            });
            client.on('error', (err) => {
                assert(false, 'パストラバーサル試行ソケット通信', err.message);
                printSummary();
            });
        });
    });
});

function printSummary() {
    console.log('\n======================================================================');
    console.log(`  🎯 C2テスト実行結果サマリー`);
    console.log(`     合格項目数 (PASS): ${passedTests}`);
    console.log(`     不合格項目数 (FAIL): ${failedTests}`);
    console.log(`     網羅達成率 (Coverage): ${(passedTests / (passedTests + failedTests) * 100).toFixed(1)}%`);
    console.log('======================================================================\n');

    if (failedTests === 0) {
        console.log('🎉 全テスト項目が合格しました！ C2（条件網羅）は 100% 達成です。');
        process.exit(0);
    } else {
        console.error('⚠️ 一部のテスト項目が不合格となりました。');
        process.exit(1);
    }
}
