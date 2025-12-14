# TaskQuest V1 実装メモ（日本語）

## 仕様対応
- **差分検知（docs/06）**: `detectCompletions` が `needsAction -> completed` を `(taskId, completedTime)` 基準で検出。同期が成功したときのみ `lastSnapshot` 更新。自動同期はデフォルトOFF、最小 15 分、`chrome.alarms` を使用。
- **読み取り専用スコープ**: Manifest は `https://www.googleapis.com/auth/tasks.readonly` のみ。完了/更新 API は呼ばない。
- **ゲームルール（docs/01,06）**: XP = 基本10 + 期限前ボーナス5 + 日次コンボボーナス2（3件目以降）。レベル必要 XP = `50 + level*25`。実績4種判定。日次集計はローカルタイム `YYYY-MM-DD`。
- **ローカル永続化**: `chrome.storage.local` に gameState / lastSnapshot / settings / local event log を保存。インストール/起動時にデフォルト初期化。
- **同期トリガー優先**: 手動ボタン・ポップアップ起動は interactive token、auto sync は非インタラクティブで実行。
- **失敗時挙動**: fetch/auth エラー時はスナップショット未更新・状態未更新で UI のエラー表示のみ。

## 保守的な判断
- `completedTime` が欠落するタスクは期限前ボーナスなし。後続同期でタイムスタンプが付与されても XP は再付与せず、スナップショットだけ補正。
- ポップアップの「今日のタスク」は期日が今日の未完了を優先し、残り未完了を追加して最大5件に制限。ポップアップ領域を圧迫しないための選択。

## V2 以降の差し替えポイント（Firebase 等）
- **Repository 境界**: `GameStateRepository` interface と `LocalGameStateRepository` 実装あり。`src/background/index.ts` で差し替えればクラウド保存に移行可能。
- **イベントログ**: `appendEvent` のペイロードを Firestore/Analytics に転送するだけでクラウド送信が可能。ゲームロジック変更不要。
- **ストレージヘルパー**: `src/lib/storage.ts` に集約。暗号化や同期導入時はここを変更すれば UI/ロジックは極小影響。
- **API クライアント**: `src/lib/googleTasksClient.ts` に Tasks API と OAuth を集約。バックエンドプロキシや write スコープ追加もここで完結。
- **ビルド/設定**: Manifest のスコープと権限は最小構成。V2 でスコープ追加やエンドポイント注入する場合はビルド時に差し替え可能。
