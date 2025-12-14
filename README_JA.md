# TaskQuest (日本語版)

TaskQuest は Manifest V3 ベースの Chrome 拡張です。Google Tasks を読み取り専用で取得し、完了を差分検知して XP・レベル・実績を付与します。V1 は完全ローカルでバックエンド不要です。

## セットアップ
1) Google Cloud Console で Chrome 拡張向け OAuth クライアントを作成し、リダイレクト URI に `https://<extension-id>.chromiumapp.org` を追加。  
2) 生成したクライアント ID を `public/manifest.json` の `oauth2.client_id` に設定（スコープは Tasks read-only のまま）。  
3) 依存インストール: `npm install`。  
4) ビルド: `npm run build`（成果物は `dist/` に出力）。  

## Chrome への読み込み
1) `chrome://extensions` を開き、デベロッパーモードを有効化。  
2) 「パッケージ化されていない拡張機能を読み込む」で `dist/` ディレクトリを選択。  
3) 拡張アイコンをクリックし、Google にサインインして Tasks 読み取り権限を付与。  

## 使い方
- ポップアップでレベル、XPバー、今日の未完了タスク上位を表示。  
- 「Sync now」でタスクを取得し、完了分に XP を付与。  
- オプションページで自動同期（15分以上、デフォルトOFF）と XP ルール定数を調整可能。  
- XP獲得／レベルアップ／実績解除時に通知。  

## 仕様メモ
- スコープは `https://www.googleapis.com/auth/tasks.readonly`。タスク完了操作は提供しません。  
- 自動同期は `chrome.alarms` で 15 分以上の間隔のみ許可。  
- 差分検知は `(taskId, completedTime)` を一意キーとし、同期成功時のみスナップショット更新。  
- エラー時はスナップショット未更新で二重計上を防ぎ、UI はエラー表示のみで固まりません。  

## ビルドスクリプト
- `npm run build`: background/popup/options を esbuild でバンドルし、public を dist へコピー。  
- `npm run typecheck`: TypeScript 型チェック（noEmit）。  
