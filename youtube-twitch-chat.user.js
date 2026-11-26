// ==UserScript==
// @name         Replace YouTube Chat With Twitch Chat
// @namespace    https://github.com/get543/replace-youtubechat-with-twitchchat
// @version      2.0.4
// @description  Replaces YouTube live chat with the matching Twitch chat, with on-page settings.
// @match        https://www.youtube.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const TWITCH_FRAME_ID = 'youtube-to-twitch-chat-frame';
  const SETTINGS_ID = 'youtube-to-twitch-chat-settings';
  const SWITCH_BUTTON_ID = 'youtube-to-twitch-chat-switch';
  const STORAGE_KEY = 'youtubeTwitchChat.settings.v1';
  if (document.getElementById(SETTINGS_ID)) return;

  const DEFAULT_PREFERENCES = { enabled: true, overrides: {} };
  let preferences = loadPreferences();
  let retryTimer;
  let hideTimer;
  let navigationTimer;
  let pageIsLive = false;
  let navigationInProgress = false;

  function loadPreferences() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return { ...DEFAULT_PREFERENCES, overrides: {} };

    const parsed = JSON.parse(stored);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.enabled !== 'boolean' ||
      !parsed.overrides ||
      typeof parsed.overrides !== 'object' ||
      Array.isArray(parsed.overrides)
    ) {
      throw new Error('Saved YouTube-to-Twitch chat settings are invalid.');
    }

    return parsed;
  }

  function savePreferences() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  }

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

      let key = name.toLowerCase();
      try {
        key = new URL(element.href, location.origin).pathname;
      } catch (_error) {
        // Keep the display-name fallback if the channel URL is unavailable.
      }

      return { name, key };
    }

    return null;
  }

  function toTwitchLogin(value) {
    return String(value || '')
      .trim()
      .replace(/^(?:https?:\/\/)?(?:www\.)?twitch\.tv\//i, '')
      .split(/[/?#]/)[0]
      .replace(/^@/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');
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

  function isLiveStream() {
    const watchFlexy = document.querySelector('ytd-watch-flexy');
    if (watchFlexy?.hasAttribute('is-live-video')) return true;

    const player = document.getElementById('movie_player');
    const isLiveNow =
      player?.getPlayerResponse?.()?.microformat?.playerMicroformatRenderer
        ?.liveBroadcastDetails?.isLiveNow;
    if (typeof isLiveNow === 'boolean') return isLiveNow;

    return Boolean(document.querySelector('#movie_player .ytp-live'));
  }

  function getResolvedChannel() {
    const youtube = getYouTubeChannelInfo();
    if (!youtube) return null;

    const automatic = inferredTwitchLogin(youtube.name);
    const override = toTwitchLogin(preferences.overrides[youtube.key]);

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

  function insertTwitchChat() {
    if (!preferences.enabled || navigationInProgress || !isLiveStream()) {
      removeTwitchChat();
      return false;
    }

    const youtubeFrame = findYouTubeChatFrame();
    const channel = getResolvedChannel();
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

  function getState() {
    const channel = getResolvedChannel();
    const frame = document.getElementById(TWITCH_FRAME_ID);

    return {
      enabled: preferences.enabled,
      active: Boolean(frame),
      channel: frame?.dataset.channel || channel?.twitchLogin || null,
      youtubeName: channel?.youtubeName || null,
      automatic: channel?.automatic || null,
      override: channel?.override || null
    };
  }

  function makeSettingsPanel() {
    const host = document.createElement('div');
    host.id = SETTINGS_ID;
    host.style.cssText = [
      'position:fixed!important',
      'z-index:2147483647!important',
      'top:84px!important',
      'right:16px!important',
      'width:min(320px,calc(100vw - 32px))!important',
      'color:#efeff1!important',
      'font:14px/1.4 system-ui,sans-serif!important',
      'display:none!important',
      'opacity:1!important',
      'pointer-events:auto!important',
      'transition:opacity .25s ease!important'
    ].join(';');

    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host { color: #efeff1; font: 14px/1.4 system-ui, sans-serif; }
      * { box-sizing: border-box; }
      button, input { font: inherit; }
      button {
        border: 0;
        border-radius: 6px;
        color: #fff;
        background: #9147ff;
        font-weight: 700;
        cursor: pointer;
      }
      button:hover { filter: brightness(1.12); }
      button:focus-visible, input:focus-visible {
        outline: 2px solid #bf94ff;
        outline-offset: 2px;
      }
      #toolbar {
        display: flex;
        width: 100%;
        gap: 8px;
        justify-content: flex-end;
      }
      #${SWITCH_BUTTON_ID} {
        flex: 1 1 auto;
        min-width: 0;
        padding: 9px 6px;
        font-size: 12px;
        white-space: nowrap;
        box-shadow: 0 2px 10px #0008;
      }
      #launcher {
        flex: 0 0 104px;
        width: 104px;
        padding: 9px 6px;
        background: #3a3a3d;
        white-space: nowrap;
        box-shadow: 0 2px 10px #0008;
      }
      #panel {
        width: 100%;
        margin-top: 8px;
        padding: 16px;
        border: 1px solid #3a3a3d;
        border-radius: 10px;
        background: #18181b;
        box-shadow: 0 8px 28px #000a;
      }
      #panel[hidden] { display: none; }
      h2 { margin: 0 0 8px; font-size: 17px; }
      #status { margin: 0 0 12px; color: #c4c4cc; overflow-wrap: anywhere; }
      label { display: block; margin: 12px 0 5px; font-weight: 700; }
      input {
        width: 100%;
        padding: 9px 10px;
        border: 1px solid #464649;
        border-radius: 6px;
        color: #efeff1;
        background: #0e0e10;
      }
      .row { display: flex; gap: 8px; margin-top: 8px; }
      .row button { flex: 1; padding: 9px 8px; }
      .secondary { background: #3a3a3d; }
      #message { min-height: 20px; margin-top: 8px; color: #bf94ff; }
    `;
    shadow.appendChild(style);

    const toolbar = document.createElement('div');
    toolbar.id = 'toolbar';
    const switchButton = document.createElement('button');
    switchButton.id = SWITCH_BUTTON_ID;
    switchButton.type = 'button';
    switchButton.setAttribute('aria-live', 'polite');
    toolbar.appendChild(switchButton);

    const launcher = document.createElement('button');
    launcher.id = 'launcher';
    launcher.type = 'button';
    launcher.className = 'secondary';
    launcher.style.cssText = 'height:38px!important';
    launcher.textContent = 'Chat settings';
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 'panel');
    toolbar.appendChild(launcher);

    const panel = document.createElement('section');
    panel.id = 'panel';
    panel.setAttribute('aria-label', 'YouTube to Twitch chat settings');
    panel.hidden = true;

    const heading = document.createElement('h2');
    heading.textContent = 'YouTube → Twitch Chat';
    panel.appendChild(heading);

    const status = document.createElement('p');
    status.id = 'status';
    status.setAttribute('role', 'status');
    panel.appendChild(status);

    const channelLabel = document.createElement('label');
    channelLabel.htmlFor = 'channel';
    channelLabel.textContent = 'Twitch channel override';
    panel.appendChild(channelLabel);

    const channelInput = document.createElement('input');
    channelInput.id = 'channel';
    channelInput.autocomplete = 'off';
    channelInput.placeholder = 'channel or twitch.tv/channel';
    panel.appendChild(channelInput);

    const buttonRow = document.createElement('div');
    buttonRow.className = 'row';
    const saveButton = document.createElement('button');
    saveButton.id = 'save';
    saveButton.type = 'button';
    saveButton.textContent = 'Save';
    const automaticButton = document.createElement('button');
    automaticButton.id = 'automatic';
    automaticButton.type = 'button';
    automaticButton.className = 'secondary';
    automaticButton.textContent = 'Use automatic';
    buttonRow.append(saveButton, automaticButton);
    panel.appendChild(buttonRow);

    const message = document.createElement('div');
    message.id = 'message';
    message.setAttribute('role', 'status');
    message.setAttribute('aria-live', 'polite');
    panel.appendChild(message);

    shadow.append(toolbar, panel);

    function setPanelOpen(open) {
      panel.hidden = !open;
      launcher.textContent = open ? '×' : 'Chat settings';
      launcher.setAttribute('aria-label', open ? 'Close chat settings' : 'Chat settings');
      launcher.setAttribute('aria-expanded', String(open));
      launcher.title = open ? 'Close chat settings' : 'Chat settings';
      if (open) channelInput.focus();
    }

    function hideControls() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        if (!pageIsLive) return;
        host.style.setProperty('opacity', '0', 'important');
        host.style.setProperty('pointer-events', 'none', 'important');
      }, 2200);
    }

    function showControls() {
      if (!pageIsLive) return;
      clearTimeout(hideTimer);
      host.style.setProperty('opacity', '1', 'important');
      host.style.setProperty('pointer-events', 'auto', 'important');
      hideControls();
    }

    function renderState() {
      const wasLive = pageIsLive;
      pageIsLive = !navigationInProgress && isLiveStream();
      if (pageIsLive) {
        host.style.setProperty('display', 'block', 'important');
        if (!wasLive) showControls();
      } else {
        clearTimeout(hideTimer);
        host.style.setProperty('display', 'none', 'important');
        host.style.setProperty('opacity', '1', 'important');
        host.style.setProperty('pointer-events', 'auto', 'important');
        setPanelOpen(false);
      }

      const state = getState();
      const source = state.override ? 'manual override' : 'automatic match';
      let statusText;
      if (!state.youtubeName) {
        statusText = 'Waiting for a YouTube channel and live chat.';
      } else if (!state.channel) {
        statusText = `${state.youtubeName} found. Enter a Twitch channel override.`;
      } else {
        const chatStatus = !state.enabled
          ? 'YouTube chat is active'
          : state.active
            ? 'Twitch chat is active'
            : 'Waiting for YouTube live chat';
        statusText =
          `${state.youtubeName} → twitch.tv/${state.channel} ` +
          `(${source}; ${chatStatus})`;
      }

      if (status.textContent !== statusText) status.textContent = statusText;
      const inputValue = state.override || '';
      if (channelInput.value !== inputValue) channelInput.value = inputValue;
      const placeholder = state.automatic || 'channel or twitch.tv/channel';
      if (channelInput.placeholder !== placeholder) channelInput.placeholder = placeholder;
      const switchText = state.enabled
        ? 'Switch to YouTube Chat'
        : 'Switch to Twitch Chat';
      if (switchButton.textContent !== switchText) {
        switchButton.textContent = switchText;
      }

      if (!host.isConnected) document.body.appendChild(host);
    }

    launcher.addEventListener('click', () => {
      showControls();
      setPanelOpen(panel.hidden);
    });

    saveButton.addEventListener('click', () => {
      const youtube = getYouTubeChannelInfo();
      const login = toTwitchLogin(channelInput.value);
      if (!youtube) {
        message.textContent = 'YouTube channel not found yet.';
        return;
      }
      if (!login) {
        message.textContent = 'Enter a valid Twitch channel.';
        return;
      }

      preferences.overrides[youtube.key] = login;
      savePreferences();
      removeTwitchChat();
      insertTwitchChat();
      message.textContent = 'Override saved for this YouTube channel.';
      renderState();
    });

    channelInput.addEventListener('keydown', (event) => {
      showControls();
      if (event.key === 'Enter') saveButton.click();
    });

    automaticButton.addEventListener('click', () => {
      const youtube = getYouTubeChannelInfo();
      if (!youtube) {
        message.textContent = 'YouTube channel not found yet.';
        return;
      }

      delete preferences.overrides[youtube.key];
      savePreferences();
      removeTwitchChat();
      insertTwitchChat();
      message.textContent = 'Automatic matching restored.';
      renderState();
    });

    switchButton.addEventListener('click', () => {
      showControls();
      preferences.enabled = !preferences.enabled;
      savePreferences();
      if (preferences.enabled) insertTwitchChat();
      else removeTwitchChat();
      message.textContent = '';
      renderState();
    });

    window.addEventListener('pointermove', showControls, { passive: true });
    window.addEventListener('pointerdown', showControls, { passive: true });
    window.addEventListener('keydown', showControls);

    renderState();
    return renderState;
  }

  const renderSettings = makeSettingsPanel();

  function scheduleInsert() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      insertTwitchChat();
      renderSettings();
    }, 250);
  }

  insertTwitchChat();

  const observer = new MutationObserver((mutations) => {
    const settingsHost = document.getElementById(SETTINGS_ID);
    if (!settingsHost?.shadowRoot?.getElementById(SWITCH_BUTTON_ID)) {
      renderSettings();
    }

    const live = isLiveStream();
    const liveIndicatorChanged = mutations.some((mutation) =>
      mutation.type === 'attributes' &&
      (
        mutation.target.matches('ytd-watch-flexy') ||
        mutation.target.closest('#movie_player')
      )
    );
    if (!navigationInProgress && (live !== pageIsLive || liveIndicatorChanged)) {
      renderSettings();
    }
    if (!live && document.getElementById(TWITCH_FRAME_ID)) removeTwitchChat();
    if (live && preferences.enabled && !document.getElementById(TWITCH_FRAME_ID)) {
      scheduleInsert();
    }
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'is-live-video']
  });

  function beginYouTubeNavigation() {
    navigationInProgress = true;
    pageIsLive = false;
    clearTimeout(hideTimer);
    clearTimeout(retryTimer);
    removeTwitchChat();
    const host = document.getElementById(SETTINGS_ID);
    if (host) {
      host.style.setProperty('display', 'none', 'important');
      host.shadowRoot?.getElementById('panel')?.setAttribute('hidden', '');
      const launcher = host.shadowRoot?.getElementById('launcher');
      launcher?.setAttribute('aria-expanded', 'false');
      if (launcher) {
        launcher.textContent = 'Chat settings';
        launcher.setAttribute('aria-label', 'Chat settings');
        launcher.title = 'Chat settings';
      }
    }
  }

  function finishYouTubeNavigation() {
    beginYouTubeNavigation();
    clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => {
      navigationInProgress = false;
      renderSettings();
      scheduleInsert();
    }, 250);
  }

  document.addEventListener('yt-navigate-start', beginYouTubeNavigation);
  document.addEventListener('yt-navigate-finish', finishYouTubeNavigation);
  window.addEventListener('popstate', finishYouTubeNavigation);
})();
