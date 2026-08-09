// YouTube is a single-page app, so this script handles both initial page loads
// and navigation between videos without a full browser refresh.

const TWITCH_FRAME_ID = 'youtube-to-twitch-chat-frame';
const STORAGE_KEY = 'youtubeTwitchChannelOverrides';
let enabled = true;
let retryTimer;

function getYouTubeChannelInfo() {
  const selectors = [
    'ytd-watch-metadata ytd-channel-name a',
    '#owner ytd-channel-name a',
    '#channel-name a'
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    const name = element?.textContent?.trim();
    if (!name) continue;

    // The channel URL is a more stable storage key than its display name.
    let key = name.toLowerCase();
    try {
      key = new URL(element.href, location.origin).pathname;
    } catch (_error) {
      // The display name remains a safe fallback.
    }

    return { name, key };
  }

  return null;
}

function toTwitchLogin(value) {
  let login = String(value || '').trim();

  // Accept either a plain login or a pasted twitch.tv/channel URL.
  login = login
    .replace(/^(?:https?:\/\/)?(?:www\.)?twitch\.tv\//i, '')
    .split(/[/?#]/)[0]
    .replace(/^@/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');

  return login;
}

function inferredTwitchLogin(channelName) {
  return toTwitchLogin(
    channelName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  );
}

function findYouTubeChatFrame() {
  return document.querySelector(
    'ytd-live-chat-frame iframe#chatframe, iframe#chatframe'
  );
}

async function getOverrides() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return result[STORAGE_KEY] || {};
}

async function getResolvedChannel() {
  const youtube = getYouTubeChannelInfo();
  if (!youtube) return null;

  const overrides = await getOverrides();
  const automatic = inferredTwitchLogin(youtube.name);
  const override = toTwitchLogin(overrides[youtube.key]);

  return {
    youtubeName: youtube.name,
    youtubeKey: youtube.key,
    automatic,
    override: override || null,
    twitchLogin: override || automatic
  };
}

function removeTwitchChat() {
  document.getElementById(TWITCH_FRAME_ID)?.remove();
  const youtubeFrame = findYouTubeChatFrame();
  if (youtubeFrame) youtubeFrame.style.display = '';
}

async function insertTwitchChat() {
  if (!enabled) {
    removeTwitchChat();
    return false;
  }

  const youtubeFrame = findYouTubeChatFrame();
  const channel = await getResolvedChannel();
  if (!youtubeFrame || !channel?.twitchLogin) return false;

  const existingFrame = document.getElementById(TWITCH_FRAME_ID);
  if (existingFrame?.dataset.channel === channel.twitchLogin) {
    youtubeFrame.style.display = 'none';
    return true;
  }

  existingFrame?.remove();

  const twitchFrame = document.createElement('iframe');
  twitchFrame.id = TWITCH_FRAME_ID;
  twitchFrame.dataset.channel = channel.twitchLogin;
  twitchFrame.title = `${channel.twitchLogin} Twitch chat`;
  twitchFrame.allow = 'clipboard-write';
  twitchFrame.style.cssText = [
    'display:block',
    'width:100%',
    'height:100%',
    'min-height:500px',
    'border:0',
    'background:#18181b'
  ].join(';');

  const parent = encodeURIComponent(window.location.hostname);
  twitchFrame.src =
    `https://www.twitch.tv/embed/${encodeURIComponent(channel.twitchLogin)}` +
    `/chat?parent=${parent}&darkpopout`;

  youtubeFrame.style.display = 'none';
  youtubeFrame.insertAdjacentElement('afterend', twitchFrame);
  return true;
}

function scheduleInsert() {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => insertTwitchChat(), 250);
}

async function makeState() {
  const channel = await getResolvedChannel();
  const frame = document.getElementById(TWITCH_FRAME_ID);

  return {
    enabled,
    active: Boolean(frame),
    channel: frame?.dataset.channel || channel?.twitchLogin || null,
    youtubeName: channel?.youtubeName || null,
    automatic: channel?.automatic || null,
    override: channel?.override || null
  };
}

async function saveOverride(value) {
  const youtube = getYouTubeChannelInfo();
  const login = toTwitchLogin(value);
  if (!youtube) throw new Error('YouTube channel not found');
  if (!login) throw new Error('Invalid Twitch channel');

  const overrides = await getOverrides();
  overrides[youtube.key] = login;
  await chrome.storage.local.set({ [STORAGE_KEY]: overrides });

  removeTwitchChat();
  await insertTwitchChat();
}

async function clearOverride() {
  const youtube = getYouTubeChannelInfo();
  if (!youtube) throw new Error('YouTube channel not found');

  const overrides = await getOverrides();
  delete overrides[youtube.key];
  await chrome.storage.local.set({ [STORAGE_KEY]: overrides });

  removeTwitchChat();
  await insertTwitchChat();
}

insertTwitchChat();

// Once Twitch chat is mounted, ignore normal page mutations such as new chat
// messages. If YouTube removes our frame during navigation, mount it again.
const observer = new MutationObserver(() => {
  if (enabled && !document.getElementById(TWITCH_FRAME_ID)) scheduleInsert();
});
observer.observe(document.documentElement, { childList: true, subtree: true });

document.addEventListener('yt-navigate-finish', () => {
  removeTwitchChat();
  scheduleInsert();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message?.type === 'GET_CHAT_STATE') {
      sendResponse(await makeState());
      return;
    }

    if (message?.type === 'TOGGLE_TWITCH_CHAT') {
      enabled = !enabled;
      if (enabled) await insertTwitchChat();
      else removeTwitchChat();
      sendResponse(await makeState());
      return;
    }

    if (message?.type === 'SET_CHANNEL_OVERRIDE') {
      await saveOverride(message.channel);
      sendResponse(await makeState());
      return;
    }

    if (message?.type === 'CLEAR_CHANNEL_OVERRIDE') {
      await clearOverride();
      sendResponse(await makeState());
    }
  })().catch((error) => sendResponse({ error: error.message }));

  // Keep the message port open while storage and DOM work completes.
  return true;
});
