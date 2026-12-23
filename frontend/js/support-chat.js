const CHAT_API = "/api/support/chat";
const MAX_MESSAGES = 8;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function appendStylesheet() {
  if (document.querySelector('link[data-support-chat-styles]')) return;
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = new URL("../css/support-chat.css", import.meta.url).href;
  stylesheet.dataset.supportChatStyles = "true";
  document.head.append(stylesheet);
}

function addMessage(list, role, text) {
  const item = createElement("li", `support-chat-message support-chat-message-${role}`);
  item.setAttribute("aria-label", role === "assistant" ? "Studio Assistant" : "You");
  item.textContent = text;
  list.append(item);
  list.scrollTop = list.scrollHeight;
  return item;
}

function initializeSupportChat() {
  if (document.querySelector(".support-chat")) return;
  appendStylesheet();

  const root = createElement("div", "support-chat");
  const trigger = createElement("button", "support-chat-trigger");
  trigger.type = "button";
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", "support-chat-panel");
  trigger.setAttribute("aria-label", "Open LAST ONE STUDIO support chat");
  const triggerIcon = createElement("span", "support-chat-trigger-icon", "?");
  triggerIcon.setAttribute("aria-hidden", "true");
  trigger.append(triggerIcon, createElement("span", "", "Need help?"));

  const panel = createElement("section", "support-chat-panel");
  panel.id = "support-chat-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-labelledby", "support-chat-title");

  const header = createElement("header", "support-chat-header");
  const headerCopy = createElement("div", "support-chat-header-copy");
  const title = createElement("h2", "", "Studio Assistant");
  title.id = "support-chat-title";
  headerCopy.append(title, createElement("p", "", "Services, pricing, Academy and internships"));
  const closeButton = createElement("button", "support-chat-close", "Close");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close support chat");
  header.append(headerCopy, closeButton);

  const status = createElement("p", "support-chat-status", "Quick help is available. Avoid sharing passwords or private details.");
  status.setAttribute("role", "status");
  const messages = createElement("ol", "support-chat-messages");
  messages.setAttribute("aria-label", "Chat messages");
  messages.setAttribute("aria-live", "polite");
  messages.setAttribute("aria-relevant", "additions");
  addMessage(messages, "assistant", "Hi! I can help you find services, pricing, campaign support, courses or internship information.");

  const suggestions = createElement("div", "support-chat-suggestions");
  suggestions.setAttribute("aria-label", "Suggested questions");
  [
    "What services do you offer?",
    "How does pricing work?",
    "Tell me about internships"
  ].forEach((question) => {
    const suggestion = createElement("button", "", question);
    suggestion.type = "button";
    suggestion.addEventListener("click", () => sendMessage(question));
    suggestions.append(suggestion);
  });

  const shortcuts = createElement("nav", "support-chat-shortcuts");
  shortcuts.setAttribute("aria-label", "Useful studio links");
  [
    ["Services", "services.html"],
    ["Academy", "academy.html"],
    ["Internships", "internships.html"],
    ["Contact", "index.html#contact"]
  ].forEach(([label, href]) => {
    const link = createElement("a", "", label);
    link.href = href;
    shortcuts.append(link);
  });

  const form = createElement("form", "support-chat-form");
  const input = createElement("input", "support-chat-input");
  input.type = "text";
  input.name = "message";
  input.maxLength = 1000;
  input.autocomplete = "off";
  input.required = true;
  input.placeholder = "Ask us a question...";
  input.setAttribute("aria-label", "Your message");
  const sendButton = createElement("button", "support-chat-send", "Send");
  sendButton.type = "submit";
  form.append(input, sendButton);

  const disclosure = createElement("p", "support-chat-disclosure", "When enabled, Gemini's free tier may process chat messages. Please do not share passwords, payment details or sensitive personal information.");
  panel.append(header, status, messages, suggestions, shortcuts, form, disclosure);
  root.append(trigger, panel);
  document.body.append(root);

  let conversation = [];
  let isSending = false;

  function setOpen(open) {
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    if (open) input.focus();
    else trigger.focus();
  }

  async function sendMessage(text) {
    const message = String(text || "").trim();
    if (!message || isSending) return;
    conversation.push({ role: "user", text: message });
    conversation = conversation.slice(-MAX_MESSAGES);
    addMessage(messages, "user", message);
    suggestions.hidden = true;
    input.value = "";
    isSending = true;
    sendButton.disabled = true;
    input.disabled = true;
    status.textContent = "Finding the right information...";

    try {
      const response = await fetch(CHAT_API, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversation })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "The support service is unavailable.");
      if (typeof payload.reply !== "string" || !payload.reply.trim()) throw new Error("The support service returned an empty reply.");
      addMessage(messages, "assistant", payload.reply.trim());
      conversation.push({ role: "model", text: payload.reply.trim() });
      conversation = conversation.slice(-MAX_MESSAGES);
      status.textContent = payload.notice || (payload.mode === "ai" ? "Answered with Gemini AI." : "Quick-help mode.");
    } catch (error) {
      addMessage(messages, "assistant", "I couldn't get an answer just now. Please try again or use the Contact link below to reach the studio.");
      status.textContent = error.message;
    } finally {
      isSending = false;
      sendButton.disabled = false;
      input.disabled = false;
      input.focus();
    }
  }

  trigger.addEventListener("click", () => setOpen(panel.hidden));
  closeButton.addEventListener("click", () => setOpen(false));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(input.value);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });
}

initializeSupportChat();
