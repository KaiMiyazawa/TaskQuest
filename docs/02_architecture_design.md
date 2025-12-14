# docs/02_architecture_design.md

## V1 アーキテクチャ設計（バックエンドなし）

### 1. コンポーネント構成

* **Service Worker (background)**

  * OAuth トークン管理
  * Tasks API 呼び出し
  * 定期ポーリング（オプション）
  * 完了差分検知
  * Game Engine 起動

* **Popup UI**

  * タスク概要表示
  * ゲーム進捗（XP/レベル/アバター）
  * 手動同期ボタン

* **Options UI**

  * 設定画面

* **Storage Layer**

  * chrome.storage.local

---

### 2. データフロー

1. Popup 起動 or 定期ポーリング
2. Service Worker が Tasks API で tasks.list
3. lastSnapshot と比較し完成差分を抽出
4. 完了イベントを Game Engine へ渡す
5. Game Engine が XP/レベル/実績を更新
6. 更新状態を storage.local に保存
7. Popup / Notification が更新を表示

---

### 3. 永続化データ設計（local）

#### 3.1 storage schema（提案）

```json
{
  "gameState": {
    "currentXP": 0,
    "currentLevel": 1,
    "achievements": {
      "firstComplete": false,
      "fiveInDay": false,
      "sevenDayStreak": false,
      "hundredTotal": false
    },
    "stats": {
      "totalCompleted": 0,
      "dailyCompleted": {
        "2025-12-11": 3
      },
      "streakDays": 2
    }
  },
  "lastSnapshot": {
    "taskIdA": { "status": "needsAction", "completed": null },
    "taskIdB": { "status": "completed", "completed": "..." }
  },
  "settings": {
    "autoSyncEnabled": false,
    "autoSyncIntervalMin": 15,
    "xpRules": {
      "baseComplete": 10,
      "beforeDueBonus": 5,
      "dailyComboBonus": 2,
      "comboThreshold": 3
    }
  }
}
```

---

### 4. V2を見据えた境界設計（V1で仕込む）

#### 4.1 GameStateRepository Interface

V1 は local 実装のみ。ただし interface を切る。

* `GameStateRepository.get()`
* `GameStateRepository.save(gameState)`
* `GameStateRepository.appendEvent(event)`（V1は local array, V2でクラウド送信）

V2導入時に `CloudGameStateRepository` を追加し差し替え可能に。

#### 4.2 Event Log Format（送信はV2）

```json
{
  "type": "TASK_COMPLETED",
  "taskId": "...",
  "taskListId": "...",
  "timestamp": "...",
  "xpGained": 12,
  "meta": {
    "beforeDue": true,
    "dailyCombo": true
  }
}
```

---

### 5. セキュリティ・権限

* Google OAuth scopes は必要最低限（初期は read-only、完了操作も拡張で行うなら update を追加）
* storage 内の token は最小化・失効時再認証

---
