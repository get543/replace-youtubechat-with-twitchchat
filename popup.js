const status = document.getElementById('status');
const message = document.getElementById('message');
const channelInput = document.getElementById('channelInput');
const saveButton = document.getElementById('saveChannel');
const automaticButton = document.getElementById('useAutomatic');
const toggleButton = document.getElementById('toggleChat');
let activeTabId;

function setControlsDisabled(disabled) {
  channelInput.disabled = disabled;
  saveButton.disabled = disabled;
  automaticButton.disabled = disabled;
  toggleButton.disabled = disabled;
}

function setState(state) {
  if (state.error) throw new Error(state.error);

  const source = state.override ? 'manual override' : 'automatic match';
  status.textContent = state.youtubeName
    ? `${state.youtubeName} → twitch.tv/${state.channel} (${source})`
    : 'Waiting for a YouTube channel and live chat.';

  channelInput.value = state.override || '';
  channelInput.placeholder = state.automatic || 'channel or twitch.tv/channel';
  toggleButton.textContent = state.enabled
    ? 'Show YouTube chat'
    : 'Show Twitch chat';
}

async function sendToPage(type, extra = {}) {
  if (!activeTabId) throw new Error('No active tab');
  return chrome.tabs.sendMessage(activeTabId, { type, ...extra });
}

async function initialize() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id;
    if (!tab?.url?.startsWith('https://www.youtube.com/')) {
      throw new Error('Not a YouTube page');
    }

    setState(await sendToPage('GET_CHAT_STATE'));
    setControlsDisabled(false);
  } catch (_error) {
    status.textContent = 'Open or reload a YouTube video page first.';
  }
}

saveButton.addEventListener('click', async () => {
  const channel = channelInput.value.trim();
  if (!channel) {
    message.textContent = 'Enter a Twitch channel first.';
    return;
  }

  setControlsDisabled(true);
  try {
    const state = await sendToPage('SET_CHANNEL_OVERRIDE', { channel });
    setState(state);
    message.textContent = 'Override saved for this YouTube channel.';
  } catch (error) {
    message.textContent = error.message || 'Could not save the override.';
  } finally {
    setControlsDisabled(false);
  }
});

automaticButton.addEventListener('click', async () => {
  setControlsDisabled(true);
  try {
    const state = await sendToPage('CLEAR_CHANNEL_OVERRIDE');
    setState(state);
    message.textContent = 'Automatic matching restored.';
  } catch (error) {
    message.textContent = error.message || 'Could not clear the override.';
  } finally {
    setControlsDisabled(false);
  }
});

toggleButton.addEventListener('click', async () => {
  setControlsDisabled(true);
  try {
    setState(await sendToPage('TOGGLE_TWITCH_CHAT'));
    message.textContent = '';
  } catch (_error) {
    message.textContent = 'Reload the YouTube page and try again.';
  } finally {
    setControlsDisabled(false);
  }
});

channelInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') saveButton.click();
});

initialize();
