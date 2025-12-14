# TaskQuest

TaskQuest is a Manifest V3 Chrome extension that gamifies Google Tasks. V1 is fully local: it reads Tasks, detects completions, and rewards XP/levels/achievements without any backend.

## Setup
1) Create an OAuth client for Chrome extensions in Google Cloud Console and whitelist `https://<extension-id>.chromiumapp.org`.  
2) Put the generated client id into `public/manifest.json` (`oauth2.client_id`), keeping the read-only scope.  
3) Install dependencies: `npm install`.  
4) Build the extension: `npm run build` (outputs to `dist/`).  

## Load into Chrome
1) Open `chrome://extensions`, enable Developer Mode.  
2) Click “Load unpacked” and select the `dist` directory.  
3) Click the extension icon to open the popup and sign in to Google to grant Tasks read-only access.

## Usage
- Popup shows level, XP bar, and today’s top uncompleted tasks.  
- Click “Sync now” to fetch Tasks and award XP for newly completed items.  
- Options page lets you toggle auto sync (15+ min, off by default) and adjust XP rule constants.  
- Notifications fire on XP gain, level up, and new achievements.
