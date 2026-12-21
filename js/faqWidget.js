// Floating help panel. The server answers questions about Open Schedule.
const widget = document.createElement('div');
widget.className = 'faq-widget';
widget.innerHTML = `
  <section class="faq-panel" id="faq-panel" aria-label="Open Schedule help" hidden>
    <header class="faq-header">
      <div><strong>Study Help</strong><small>Open Schedule FAQ</small></div>
      <button type="button" class="faq-close" aria-label="Close help">×</button>
    </header>
    <div class="faq-messages" aria-live="polite">
      <p class="faq-reply">Hi! Ask me about tasks, subjects, deadlines or study hours.</p>
    </div>
    <div class="faq-suggestions">
      <button type="button" data-question="How do I add a subject?">Subjects</button>
      <button type="button" data-question="How does priority work?">Priority</button>
      <button type="button" data-question="How does the focus timer work?">Focus timer</button>
    </div>
    <form class="faq-form">
      <label for="faq-question" class="faq-label">Your question</label>
      <div class="faq-input-row">
        <input id="faq-question" placeholder="Ask a question…" maxlength="300" required>
        <button type="submit">Send</button>
      </div>
    </form>
  </section>
  <button type="button" class="faq-launch" aria-controls="faq-panel" aria-expanded="false">? <span>Study Help</span></button>
`;
document.body.appendChild(widget);

const panel = widget.querySelector('.faq-panel');
const launch = widget.querySelector('.faq-launch');
const input = widget.querySelector('#faq-question');
const messages = widget.querySelector('.faq-messages');
const form = widget.querySelector('.faq-form');
let busy = false;

function setOpen(open) {
  panel.hidden = !open;
  launch.setAttribute('aria-expanded', String(open));
  if (open) input.focus();
  else launch.focus();
}

function addMessage(text, className) {
  const message = document.createElement('p');
  message.className = className;
  message.textContent = text;
  messages.appendChild(message);
  messages.scrollTop = messages.scrollHeight;
  return message;
}

async function askQuestion(question) {
  if (!question.trim() || busy) return;
  busy = true;
  addMessage(question, 'faq-user');
  input.value = '';
  const reply = addMessage('Thinking…', 'faq-reply');
  try {
    // HTTP reaches Vite, which forwards the question to the TCP FAQ server.
    const response = await fetch('/api/faq', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question })
    });
    const data = await response.json();
    reply.textContent = response.ok ? data.answer : data.error;
  } catch {
    reply.textContent = 'The help server is unavailable. Please try again.';
  } finally {
    busy = false;
    messages.scrollTop = messages.scrollHeight;
  }
}

launch.addEventListener('click', () => setOpen(panel.hidden));
widget.querySelector('.faq-close').addEventListener('click', () => setOpen(false));
form.addEventListener('submit', event => {
  event.preventDefault();
  askQuestion(input.value.trim());
});
widget.querySelectorAll('[data-question]').forEach(button => {
  button.addEventListener('click', () => askQuestion(button.dataset.question));
});
widget.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden) setOpen(false);
});
