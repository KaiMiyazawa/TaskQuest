# docs/06_open_questions_resolved.md

## V1 差分検知・同期の詳細仕様

### スナップショット更新ルール

* tasks.list が成功し、差分処理（完了イベント抽出 → Game Engine適用 → storage保存）が完了したタイミングで lastSnapshot を更新する。
* tasks.list が失敗した場合は lastSnapshot を更新しない（再試行で重複計上を避けるため）。

### 完了イベントの一意性と二重計上防止

* 完了イベントは **(taskId, completedTime)** の組で一意とする。
* 同じ組が lastSnapshot に既に存在する場合、XPを付与しない。
* completedTime が取得できない場合は status のみで判定し、次回同期で completedTime が得られたら lastSnapshot を補正する。

### 同期トリガー優先順位

1. ユーザーの手動同期ボタン（最優先）
2. Popup起動時の同期（初回表示の鮮度確保）
3. 自動同期（設定でONの場合のみ。デフォルトはOFF）

### 自動同期の仕様

* autoSyncIntervalMin の最小値は **15分** とする。
* バックグラウンドでの連続起動を避けるため、アラーム（chrome.alarms）で実装する。

### Tasks API スコープ（V1）

* V1は **read-only** スコープで開始する。
* 拡張からタスク完了操作は提供しない。

  * ユーザーは Google Tasks（または連携UI）側で完了 → 拡張が差分検知して報酬化。

---

## V1 ゲーム仕様の細部

### レベル/XP

* レベル上限は設けない（V1）。
* 1タスクあたりのXP上限も設けない（V1）。

### 日次集計の基準

* dailyCompleted 等の“日付”は **ユーザー端末のローカルタイム** を基準に YYYY-MM-DD で集計する。

### 期限前ボーナス判定

* タスクに due が存在する場合のみ、due より前に completed になっていれば期限前ボーナスを付与。
* due が無いタスクは期限前ボーナスなし。

---

## V1 UI ワイヤー（簡易）

Popup構成（1画面完結）:

## [ Level / XP bar / Avatar ]

## [ Today's Top Uncompleted Tasks (3〜5件) ]

[ Sync Button ]   [ Settings ]

* タスクは“今日の未完了”を優先表示し、残りは「Google Tasksで確認」導線に任せる。