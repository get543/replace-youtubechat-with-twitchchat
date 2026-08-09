chrome.action.onClicked.addListener((tab) => {
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    function: toggleChat
  });
});

function toggleChat() {
  const youtubeChat = document.querySelector('.ytd-live-chat-renderer');
  const twitchChat = document.querySelector('.twitch-chat');

  if (youtubeChat && !twitchChat) {
    // Replace YouTube's chat with Twitch chat
    youtubeChat.remove();
    twitchChat.style.display = 'block';
  } else if (twitchChat) {
    // Replace Twitch chat with YouTube's chat
    twitchChat.style.display = 'none';
  }
}