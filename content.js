/* ────────────────────────────────────────────────────
   content.js  —  AutoFill Chrome Extension
   Runs in the context of http://127.0.0.1:5500/index.html
   Listens for FILL_FORM message and fills every field.
──────────────────────────────────────────────────── */

/* Prevent double-registering the listener if the script
   is injected more than once into the same tab.          */
if (!window.__autoFillListenerRegistered) {
  window.__autoFillListenerRegistered = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action !== 'FILL_FORM') return;

    try {
      const user   = message.user;
      const filled = fillForm(user);
      sendResponse({ success: true, filled });
    } catch (err) {
      sendResponse({ success: false, error: err.message });
    }

    /* Return true to keep the message channel open for async use */
    return true;
  });
}

/* ────────────────────────────────────────────────────
   fillForm(user)
   Maps JSONPlaceholder user fields → your form's input IDs
   (matching the IDs used in your index.html)
──────────────────────────────────────────────────── */
function fillForm(user) {
  /* Field map: { formInputId: value } */
  const fieldMap = {
    /* Personal */
    'name':        user.name,
    'username':    user.username,
    'email':       user.email,
    'phone':       user.phone,
    'website':     user.website,

    /* Address */
    'street':      user.address?.street,
    'suite':       user.address?.suite,
    'city':        user.address?.city,
    'zipcode':     user.address?.zipcode,
    'lat':         user.address?.geo?.lat,
    'lng':         user.address?.geo?.lng,

    /* Company */
    'companyName': user.company?.name,
    'catchPhrase': user.company?.catchPhrase,
    'bs':          user.company?.bs,
  };

  let filledCount = 0;

  for (const [id, value] of Object.entries(fieldMap)) {
    const el = document.getElementById(id);

    if (!el) {
      console.warn(`[AutoFill] No input found with id="${id}"`);
      continue;
    }

    if (value === undefined || value === null) continue;

    /* Set value and fire React/Vue/native change events */
    setNativeValue(el, String(value));
    filledCount++;
  }

  /* Highlight filled fields briefly */
  highlightFilled();

  return filledCount;
}

/* ────────────────────────────────────────────────────
   setNativeValue(el, value)
   Sets input value in a way that triggers React synthetic
   events AND native change/input events.
──────────────────────────────────────────────────── */
function setNativeValue(el, value) {
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype, 'value'
  )?.set;

  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(el, value);
  } else {
    el.value = value;
  }

  /* Dispatch both events for maximum framework compatibility */
  el.dispatchEvent(new Event('input',  { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/* ────────────────────────────────────────────────────
   highlightFilled()
   Brief green flash on all filled inputs
──────────────────────────────────────────────────── */
function highlightFilled() {
  /* Inject transient style if not already present */
  if (!document.getElementById('__autofill_style')) {
    const style = document.createElement('style');
    style.id = '__autofill_style';
    style.textContent = `
      @keyframes __autofill_pulse {
        0%   { box-shadow: 0 0 0 0 rgba(126,255,160,0.5); border-color: rgba(126,255,160,0.7); }
        60%  { box-shadow: 0 0 0 4px rgba(126,255,160,0.0); }
        100% { box-shadow: none; }
      }
      .__autofill_highlight {
        animation: __autofill_pulse 0.8s ease forwards !important;
      }
    `;
    document.head.appendChild(style);
  }

  /* Apply highlight to every input that now has a value */
  document.querySelectorAll('input').forEach(input => {
    if (input.value) {
      input.classList.add('__autofill_highlight');
      setTimeout(() => input.classList.remove('__autofill_highlight'), 900);
    }
  });
}