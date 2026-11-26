# YouTube to Twitch Chat

Replaces YouTube's live chat with the matching Twitch chat. Install the standalone
userscript with Tampermonkey (or a compatible userscript manager) and manage its
settings directly on YouTube.

## [⬇️ Click Here to Download ⬇️](https://addons.mozilla.org/addon/youtube-chat-to-twitch-chat/)

## Install as a userscript

1. Install Tampermonkey in your browser.
2. Open [`youtube-twitch-chat.user.js`](./youtube-twitch-chat.user.js) from this repository.
3. Click **Raw**, then confirm the installation in Tampermonkey.
4. Open or reload a YouTube livestream with live chat.
5. Use the always-visible chat switch button near the top-right of the page.

If you already installed an earlier version, update it in Tampermonkey's
Dashboard and then reload YouTube.

On livestreams, move the cursor to reveal the chat controls near the top-right.
They fade away after the cursor is idle. Use the switch button to change chats;
**Chat settings** opens the channel options and changes to a close button in
the same place. Settings are saved in YouTube's local storage on this browser.

## Install the browser extension

The original browser-extension build is still available below for users who
prefer a toolbar popup.

# Screenshots

![Preview](./screenshots/preview.png)

## Install locally

### Chromium Based Browsers

1. Download and unzip:
   [youtube-to-twitch-chat.zip](https://github.com/get543/replace-youtubechat-with-twitchchat/archive/refs/tags/V1.5.0.zip)
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select this `youtube-to-twitch-chat` folder.
6. Open or reload a YouTube livestream.

After updating an already loaded copy, click the extension's **Reload** button on the extensions page and refresh YouTube.

### Firefox Browsers

1. Download and unzip:
   [youtube-to-twitch-chat.zip](https://github.com/get543/replace-youtubechat-with-twitchchat/archive/refs/tags/V1.5.0.zip)
2. In Firefox, open:
   `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on…**
4. Open the unzipped folder and select `manifest.json`.
5. Open or refresh a YouTube livestream.
6. Pin the extension from Firefox’s extensions menu if desired.

Your saved channel overrides should work normally.

> [!NOTE]
> Important limitation :
>
> A temporary extension is removed whenever Firefox restarts. To install it permanently in regular Firefox, it must be packaged and signed through **Mozilla Add-ons**. Firefox Developer Edition and Nightly also provide development options for testing unsigned extensions.
> 
> If it doesn’t activate, open `about:addons`, select the extension, and ensure it has permission to access `youtube.com`.


## Automatic matching

The extension initially converts the YouTube display name into a likely Twitch login. For example, YouTube `Example Gaming` maps to Twitch `examplegaming`.

## Manual channel override

1. Open the extension popup while viewing the YouTube channel's video or livestream.
2. Enter a Twitch login or paste a `twitch.tv/channel` URL.
3. Click **Save**.

The mapping is stored locally for that specific YouTube channel and reused on future streams. Click **Use automatic** to delete the saved mapping and return to name-based detection.

## Troubleshooting

- Reload the extension and YouTube after installing an update.
- Make sure the video has YouTube live chat available.
- Confirm that the chosen Twitch channel exists.
- On YouTube, press `F12`, open **Console**, and look for browser or Twitch embed errors.

##### WHY TWITCH EMOTES & LOGIN DOESN'T WORK ?

> [!IMPORTANT]
> Fix Twitch Emotes & Login Issue for Firefox :
> 1. Open the Twitch channel directly and confirm you’re logged in.
> 2. Return to the YouTube stream.
> 3. Click Firefox’s **shield icon** beside the address bar.
> 4. Disable **Enhanced Tracking Protection** for `youtube.com`.
> 5. Reload the page and reopen the embedded chat.
>

> [!CAUTION]
> For Chromium ? Untested

## Credit

<a href="https://www.flaticon.com/free-icons/communication" title="communication icons">Communication icons created by Vectors Market - Flaticon</a>