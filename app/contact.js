// ---------- Contact the Developer ----------
// A short form in Settings that sends a question, comment, or concern to the
// developer by email, through Web3Forms (https://web3forms.com). Web3Forms
// holds the developer's address and forwards each message to it, so the
// address never appears in the app. If the sender adds their email, it
// becomes the Reply-To, and the developer's address is only revealed to them
// if the developer replies.
//
// Only what's typed in the form is sent: nothing about your firearms,
// settings, or backups.

// The Web3Forms access key for the developer's inbox. Web3Forms says this key
// is safe to publish. If it's ever emptied, Contact the Developer is left out of
// the Settings list.
const CONTACT_ACCESS_KEY = '4c737837-4167-46e4-b019-4e87e8c35513';
const CONTACT_ENDPOINT = 'https://api.web3forms.com/submit';
const CONTACT_MAX_LENGTH = 4000;
const CONTACT_OFFLINE_TEXT = 'You’re offline. Your message stays here, so you can send it once you’re back online.';

function contactReady() {
  return Boolean(CONTACT_ACCESS_KEY);
}

// Shows a line under the form (or hides it with no text), folding it in or
// out with the theme's motion.
function showContactStatus(text, kind = '') {
  const el = $('contact-status');
  const hide = !text;
  if (el.textContent === text && el.hidden === hide && el.dataset.kind === kind) return;
  animateSize(el, () => {
    el.textContent = text;
    el.dataset.kind = kind;
    el.hidden = hide;
  });
}

let contactSending = false;

// Sending needs a connection; the typed message stays put while offline.
function updateContactOnline() {
  if (contactSending) return;
  const online = navigator.onLine !== false;
  if (!online) showContactStatus(CONTACT_OFFLINE_TEXT, 'offline');
  else if ($('contact-status').dataset.kind === 'offline') showContactStatus('');
}

function contactPayload() {
  const topic = $('contact-topic').value;
  const email = $('contact-email').value.trim();
  const payload = {
    access_key: CONTACT_ACCESS_KEY,
    subject: `Quartermaster: ${topic}`,
    from_name: 'Quartermaster',
    topic,
    message: $('contact-message').value.trim(),
    botcheck: $('contact-botcheck').checked,
  };
  // Web3Forms uses the "email" field as the Reply-To address.
  if (email) payload.email = email;
  return payload;
}

// Checks the form; returns a sentence about the first problem, or ''.
function contactProblem() {
  const message = $('contact-message').value.trim();
  if (!message) return 'Please type a message first.';
  if (message.length > CONTACT_MAX_LENGTH) return `Please keep the message under ${CONTACT_MAX_LENGTH.toLocaleString()} characters.`;
  const email = $('contact-email');
  if (email.value.trim() && !email.checkValidity()) return 'That email address doesn’t look right. Check it, or leave it blank.';
  return '';
}

async function sendContactMessage() {
  const problem = contactProblem();
  if (problem) {
    showContactStatus(problem, 'error');
    ($('contact-message').value.trim() ? $('contact-email') : $('contact-message')).focus();
    return;
  }
  if (navigator.onLine === false) {
    showContactStatus(CONTACT_OFFLINE_TEXT, 'offline');
    return;
  }
  if (!contactReady()) {
    showContactStatus('Messages can’t be sent from this version of the app yet.', 'error');
    return;
  }
  contactSending = true;
  $('contact-send').disabled = true;
  $('contact-send').textContent = 'Sending…';
  showContactStatus('');
  try {
    const res = await fetch(CONTACT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(contactPayload()),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || !result.success) throw new Error(result.message || `HTTP ${res.status}`);
    contactSent(Boolean(contactPayload().email));
  } catch {
    showContactStatus(navigator.onLine === false
      ? CONTACT_OFFLINE_TEXT
      : 'The message couldn’t be sent. Please try again in a little while.', 'error');
  } finally {
    contactSending = false;
    $('contact-send').disabled = false;
    $('contact-send').textContent = 'Send message';
    updateContactOnline();
  }
}

// Swaps the form for a thank-you note, then clears the form for next time.
function contactSent(withEmail) {
  $('contact-sent-text').textContent = withEmail
    ? 'Thanks for writing. If the developer replies, it will come to the email you gave.'
    : 'Thanks for writing. You didn’t add an email, so there’s no way to send you a reply.';
  animateSize($('contact-box'), () => {
    $('contact-form').hidden = true;
    $('contact-sent').hidden = false;
  });
  $('contact-message').value = '';
  $('contact-topic').selectedIndex = 0;
  $('contact-status').hidden = true;
  $('contact-another').focus();
}

$('contact-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!contactSending) sendContactMessage();
});
// Fixing a problem clears the note about it.
$('contact-form').addEventListener('input', () => {
  if ($('contact-status').dataset.kind === 'error') showContactStatus('');
});
$('contact-another').addEventListener('click', () => {
  animateSize($('contact-box'), () => {
    $('contact-sent').hidden = true;
    $('contact-form').hidden = false;
  });
  $('contact-message').focus();
});
window.addEventListener('online', updateContactOnline);
window.addEventListener('offline', updateContactOnline);
updateContactOnline();
