// Panel logic: key setup, question box, answer display. No key is ever
// written here — it goes to the main process, which saves it locally.
const $ = (id) => document.getElementById(id);
const shot = $('shot');
const keybox = $('keybox');
const keyinput = $('keyinput');
const q = $('q');
const askBtn = $('ask');
const answer = $('answer');
const status = $('status');

function showShot(dataUrl) {
  if (!dataUrl) return;
  shot.src = dataUrl;
  shot.style.display = 'block';
  q.focus(); // Panel just opened — cursor ready to type.
}

async function refreshKeyState() {
  const { hasKey } = await window.api.keyStatus();
  keybox.style.display = hasKey ? 'none' : 'block';
  askBtn.disabled = !hasKey;
  if (!hasKey) status.textContent = 'Save your Gemini key to start asking.';
}

$('savekey').addEventListener('click', async () => {
  const key = keyinput.value.trim();
  if (!key) return;
  try {
    await window.api.saveKey(key);
    keyinput.value = '';
    status.textContent = 'Key saved on this PC.';
    refreshKeyState();
  } catch (err) {
    status.textContent = 'Could not save the key: ' + err.message;
  }
});

async function ask() {
  const question = q.value.trim();
  if (!question) return;
  askBtn.disabled = true;
  answer.textContent = 'Thinking…';
  status.textContent = '';
  try {
    const res = await window.api.ask(question);
    answer.textContent = res.ok ? res.answer : 'Error: ' + res.error;
  } catch (err) {
    answer.textContent = 'Error: ' + err.message;
  }
  askBtn.disabled = false;
}

askBtn.addEventListener('click', ask);
q.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    ask();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.api.closePanel();
});
$('close').addEventListener('click', () => window.api.closePanel());
window.api.onShot(showShot);

window.api.getShot().then(showShot);
refreshKeyState();
