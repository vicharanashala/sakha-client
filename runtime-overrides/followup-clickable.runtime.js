(() => {
  const WRAPPER_CLASS = 'sakha-followup-buttons';
  const BUTTON_CLASS = 'sakha-followup-button';

  function normalize(text) {
    return String(text || '').replace(/\r/g, '');
  }

  function stripBullet(text) {
    return String(text || '').replace(/^\s*([-*•]|\d+[\.)])\s*/, '').trim();
  }

  function sendPrompt(question) {
    const q = String(question || '').trim();
    if (!q) return;

    const textarea = document.querySelector('textarea');
    let form = null;
    if (textarea) {
      form = textarea.closest('form');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
      if (setter) {
        setter.call(textarea, q);
      } else {
        textarea.value = q;
      }
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
      textarea.focus();
    }

    if (form && typeof form.requestSubmit === 'function') {
      form.requestSubmit();
      return;
    }

    const submit = Array.from(document.querySelectorAll('button')).find(
      (btn) => btn.type === 'submit' && !btn.disabled,
    );
    if (submit) {
      submit.click();
      return;
    }

    if (textarea) {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
        }),
      );
    }
  }

  function extractQuestions(root) {
    const text = normalize(root?.innerText || '');
    if (!/follow\s*-?\s*up questions/i.test(text)) {
      return [];
    }

    const questions = [];
    root.querySelectorAll('li').forEach((li) => {
      const q = stripBullet(li.textContent);
      if (q && q.length <= 180 && q.includes('?')) {
        questions.push(q);
      }
    });

    if (questions.length > 0) {
      return Array.from(new Set(questions)).slice(0, 8);
    }

    const match = text.match(/follow\s*-?\s*up questions\s*:?\s*\n?([\s\S]*)/i);
    if (!match) return [];

    const lines = match[1]
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    for (const line of lines) {
      const q = stripBullet(line.split('•')[0]);
      if (q && q.length <= 180 && q.includes('?')) {
        questions.push(q);
      } else if (questions.length > 0) {
        break;
      }
    }

    return Array.from(new Set(questions)).slice(0, 8);
  }

  function bindListItems(root, questions) {
    const set = new Set(questions);
    root.querySelectorAll('li').forEach((li) => {
      const q = stripBullet(li.textContent);
      if (!set.has(q)) return;
      li.style.cursor = 'pointer';
      li.style.textDecoration = 'underline';
      li.style.textUnderlineOffset = '2px';
      li.style.pointerEvents = 'auto';
      if (!li.dataset.sakhaClickBound) {
        li.dataset.sakhaClickBound = '1';
        li.addEventListener('click', () => sendPrompt(q));
      }
    });
  }

  function createButton(question) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BUTTON_CLASS;
    btn.textContent = question;
    btn.style.border = '1px solid #4b5563';
    btn.style.borderRadius = '999px';
    btn.style.padding = '6px 10px';
    btn.style.fontSize = '12px';
    btn.style.cursor = 'pointer';
    btn.style.background = 'transparent';
    btn.style.color = 'inherit';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sendPrompt(question);
    });
    return btn;
  }

  function mountButtons(root, questions) {
    const headingNode = Array.from(root.querySelectorAll('p,div,span,strong')).find((node) =>
      /^\s*follow\s*-?\s*up questions\s*:?\s*$/i.test((node.textContent || '').trim()),
    );
    const host = headingNode?.parentElement || root;
    if (!host) return;

    let wrapper = host.querySelector(`.${WRAPPER_CLASS}`);
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.className = WRAPPER_CLASS;
      wrapper.style.display = 'flex';
      wrapper.style.flexWrap = 'wrap';
      wrapper.style.gap = '8px';
      wrapper.style.marginTop = '8px';
      host.appendChild(wrapper);
    }

    const signature = questions.join('||');
    if (wrapper.dataset.signature === signature) {
      return;
    }
    wrapper.dataset.signature = signature;
    wrapper.innerHTML = '';
    questions.forEach((q) => wrapper.appendChild(createButton(q)));
  }

  function processRoot(root) {
    const questions = extractQuestions(root);
    if (!questions.length) return;
    bindListItems(root, questions);
    mountButtons(root, questions);
  }

  function enhanceAll() {
    document
      .querySelectorAll('.text-message, .markdown.prose, .message-render, .prose')
      .forEach((root) => processRoot(root));
  }

  let scheduled = false;
  function scheduleEnhance() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      enhanceAll();
    });
  }

  const observer = new MutationObserver(() => scheduleEnhance());
  observer.observe(document.body, { childList: true, subtree: true });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleEnhance);
  } else {
    scheduleEnhance();
  }
})();
