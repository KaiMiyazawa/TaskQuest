# docs/03_implementation_plan_v1.md

## V1 実装手順書（Codex向け）

### フェーズ0: リポジトリ作成

* TypeScript + React（or Svelte）で構築
* 推奨構成:

  * /src/background
  * /src/popup
  * /src/options
  * /src/lib (api, game, storage)
  * /public (manifest, icons)

---

### フェーズ1: Manifest v3 基盤

1. manifest.json 作成
2. permissions / host_permissions 最小化
3. background service worker 登録
4. popup / options を紐づけ

---

### フェーズ2: OAuth2 認証と Tasks API 疎通

1. Chrome Identity API で OAuth2 フロー
2. access token 取得/更新
3. tasklists.list / tasks.list を呼び出し
4. 取得結果を popup に表示

---

### フェーズ3: 差分検知

1. lastSnapshot を読み込み
2. 新規 tasks.list 結果を map 化
3. `needsAction -> completed` を抽出
4. 完了イベント配列を作成

---

### フェーズ4: Game Engine

1. applyCompletionEvents(events)
2. XP算出
3. レベルアップ判定
4. 実績判定
5. stats 更新
6. storage 保存

---

### フェーズ5: UI/UX + 演出

1. Popup に XPバー / レベル / アバター表示
2. 手動同期ボタン → background に sync 要求
3. Notification:

   * XP獲得
   * レベルアップ
   * 実績解除（任意）

---

### フェーズ6: テストと公開準備

1. エラー系テスト（token失効 / API失敗 / storage空）
2. API レートに配慮した interval
3. プライバシーポリシー作成
4. Chrome Web Store 申請用の素材作成

---

## 期待するモジュール分割（コード指針）

### /src/lib/googleTasksClient.ts

* getTaskLists()
* getTasks(taskListId)
* withAuth()

### /src/lib/diffDetector.ts

* detectCompletions(prevSnapshot, newTasks)

### /src/lib/gameEngine.ts

* applyCompletionEvents(events, gameState, settings)

### /src/lib/storage.ts

* loadGameState()
* saveGameState()
* loadSnapshot()
* saveSnapshot()
* loadSettings()
* saveSettings()

---
