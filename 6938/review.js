/* global document, window, navigator, Option, clearInterval, setInterval */
'use strict';

// Standalone review only. Everything here is fabricated, and no interaction
// sends a network request or changes a real drawing, account, or workspace.
const $ = (root, selector) => root.querySelector(selector);
const $$ = (root, selector) => [...root.querySelectorAll(selector)];
const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};
const button = (text, className = 'button small') => {
  const element = node('button', className, text);
  element.type = 'button';
  return element;
};
const on = (root, selector, event, handler) =>
  $(root, selector).addEventListener(event, handler);
const press = (root, selector, handler) => on(root, selector, 'click', handler);
const setPressed = (buttons, active) =>
  buttons.forEach((item) =>
    item.setAttribute('aria-pressed', String(item === active)),
  );
const announce = (element, text, tone = '') => {
  element.textContent = text;
  element.className = `status${tone ? ` ${tone}` : ''}`;
};
const threadBubble = (text) => node('div', 'bubble', text);
const threadReply = (text) => node('div', 'reply', text);
const options = [
  {
    id: 'context',
    title: 'What is Assistant looking at?',
    impact: 'High impact',
    finding:
      'At first open the selected tab tells you the scope. The provider and exact payload are under About. On a narrow screen the panel can obscure the drawing it describes.',
    pick: 'context-b',
    choices: [
      {
        id: 'context-a',
        name: 'A · Context in the composer',
        trade:
          'Compact on iPad and phone. Scope is visible at the point of sending, with an explicit fit control.',
        guide:
          'Fit the visible canvas, change context, open sharing details, and ask a question.',
        style: 'compact',
      },
      {
        id: 'context-b',
        name: 'B · A clear first choice',
        trade:
          'One extra decision on first open. Persistent scope, explicit sharing, and a way to peek at the drawing.',
        guide:
          'Choose a scope, review what is shared, then peek at the drawing and resume your draft.',
        style: 'guided',
      },
    ],
    mount: contextDemo,
  },
  {
    id: 'turn',
    title: 'Send, wait, recover',
    impact: 'High impact',
    finding:
      'The sent words stay in the editor box while the provider thinks. Failures appear above the composer. The ongoing send-flow fix already intends to move the prompt into the thread.',
    pick: 'turn-a',
    choices: [
      {
        id: 'turn-a',
        name: 'A · A turn in the thread',
        trade:
          'One readable timeline. Inline recovery stays next to the prompt that failed.',
        guide:
          'Send, type the next message, try a failed reply, then Retry or Edit.',
        style: 'inline',
      },
      {
        id: 'turn-b',
        name: 'B · A small request dock',
        trade:
          'The thread stays calm while a pending request or queued draft has its own fixed status.',
        guide:
          'Send a turn, queue another while it runs, and try Stop or Retry.',
        style: 'dock',
      },
    ],
    mount: turnDemo,
  },
  {
    id: 'proposal',
    title: 'See a change before applying it',
    impact: 'High impact',
    finding:
      'Show and Accept currently open a separate Suggestions pane. Layout and colour are difficult to judge in a summary alone. The in-flight work adds text answers, semantic colours, layout and an in-thread Undo.',
    pick: 'proposal-b',
    choices: [
      {
        id: 'proposal-a',
        name: 'A · Inline before and after',
        trade:
          'A compact preview and all decisions in the transcript. The small preview is schematic.',
        guide:
          'Pick a layout, switch before/after, apply and undo from the same turn.',
        style: 'card',
      },
      {
        id: 'proposal-b',
        name: 'B · Compare on the canvas',
        trade:
          'The whole drawing remains the reference. A temporary preview uses canvas space and needs careful gesture integration.',
        guide:
          'Preview on canvas, change colours, show the legend, then apply or undo.',
        style: 'canvas',
      },
    ],
    mount: proposalDemo,
  },
  {
    id: 'actions',
    title: 'Consent and action cards',
    impact: 'High impact',
    finding:
      'The parity work will let Assistant read other drawings after consent and propose mutations outside the current scene. A chat reply must make the exact action and its destination clear.',
    pick: 'actions-a',
    choices: [
      {
        id: 'actions-a',
        name: 'A · Confirm in the thread',
        trade:
          'Consent, confirmation and receipt sit together. Long action parameters can make a turn taller.',
        guide:
          'Pick a reference, allow its content, then confirm a move or open Share.',
        style: 'inline',
      },
      {
        id: 'actions-b',
        name: 'B · Focused review sheet',
        trade:
          'A roomier surface for recipients and paths, with a receipt in the original conversation.',
        guide:
          'Review a reference and an action in the sheet. Cancel or confirm.',
        style: 'sheet',
      },
    ],
    mount: actionsDemo,
  },
  {
    id: 'history',
    title: 'Know what is saved and what is left',
    impact: 'High impact',
    finding:
      'Keep for 30 days, Kept and About are grouped in a small footer. Allowance is beside Send. A user needs to know that keeping applies to the next exchange, and what a limit means for the draft.',
    pick: 'history-a',
    choices: [
      {
        id: 'history-a',
        name: 'A · History beside the thread',
        trade:
          'A compact visible count and one-exchange retention control near Send.',
        guide:
          'Keep the next exchange, open saved history, erase it, then use the last request.',
        style: 'header',
      },
      {
        id: 'history-b',
        name: 'B · A conversation details sheet',
        trade:
          'More room to explain retention and limits. One extra click for saved exchanges.',
        guide:
          'Open details, keep a turn, use up allowance and review or erase kept entries.',
        style: 'details',
      },
    ],
    mount: historyDemo,
  },
  {
    id: 'objects',
    title: 'Find, add and place reusable objects',
    impact: 'High impact',
    finding:
      'The + menu opens the stock library pane. Browse libraries opens an external catalog. Team libraries add another scope. Search and placement should work without making people travel between surfaces.',
    pick: 'library-a',
    choices: [
      {
        id: 'library-a',
        name: 'A · Insert browser',
        trade:
          'One discovery surface for personal, team, public, icons and templates. An integrated host plugin. The stock pane remains available.',
        guide:
          'Open Insert, search Public, add to My library, then place by tap or drag.',
        style: 'unified',
      },
      {
        id: 'library-b',
        name: 'B · Enhance the stock pane',
        trade:
          'Preserves the familiar library pane and its placement mechanics. Adds tabs using the existing sidebar API.',
        guide:
          'Open the library, browse Public, save an object and place it. Switch to Team.',
        style: 'sidebar',
      },
      {
        id: 'library-c',
        name: 'C · Quick insert search',
        trade:
          'Fast for known objects. Broader browsing lives in the existing pane. Native toolbar integration beyond host commands would need upstream work.',
        guide:
          'Open quick search, choose a source, search an object and tap to place.',
        style: 'palette',
      },
    ],
    mount: libraryDemo,
  },
];
const chosen = new Map();
const resets = new Map();
let theme = window.matchMedia('(prefers-color-scheme: dark)').matches
  ? 'dark'
  : 'light';
const applyTheme = () => {
  document.documentElement.dataset.theme = theme;
  const toggle = $(document, '#theme');
  toggle.textContent = theme === 'dark' ? 'Light' : 'Dark';
  toggle.setAttribute(
    'aria-label',
    `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`,
  );
};
applyTheme();
press(document, '#theme', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  applyTheme();
});

function shell(root, panelTitle = 'Assistant', layout = '') {
  root.innerHTML = `<div class="demo-shell ${layout}"><div class="editor-top"><span>‹ &nbsp; Orders architecture</span><span class="saved">● Saved</span></div><div class="editor-body"><div class="mini-canvas"><span class="slide-label">Orders</span><div class="flow"><span class="node">Web app</span><span class="flow-arrow" aria-hidden="true">↓</span><span class="node service">API</span><span class="flow-arrow" aria-hidden="true">↓</span><span class="node data">Order store</span></div><div class="dock" aria-label="Illustration of editor tools">↖ &nbsp; ✋ &nbsp; ▢ &nbsp; ◇ &nbsp; ↗ &nbsp; T &nbsp; <b>＋</b></div></div><div class="mini-panel"><div class="panel-head"><span><span class="spark" aria-hidden="true">✦</span>${panelTitle}</span><span class="fine">Orders</span></div><div class="thread"></div></div></div></div>`;
  return {
    thread: $(root, '.thread'),
    canvas: $(root, '.mini-canvas'),
    flow: $(root, '.flow'),
  };
}
function composer(placeholder = 'Ask or describe a change', initial = '') {
  const form = node('form', 'composer');
  form.innerHTML = `<textarea class="field" rows="2" aria-label="Ask or describe a change" placeholder="${placeholder}"></textarea><div class="compact-row"><span class="fine">Enter to send · Shift+Enter for a new line</span><button class="button primary small" type="submit">Send ↑</button></div>`;
  const input = $(form, 'textarea');
  input.value = initial;
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  return { form, input, send: $(form, 'button') };
}
function contextDemo(root, style) {
  const { thread, canvas, flow } = shell(root);
  const guided = style === 'guided';
  const canvasControl = button(guided ? 'Peek drawing' : 'Fit visible drawing');
  canvas.insertBefore(canvasControl, flow);
  canvasControl.setAttribute('aria-pressed', 'false');
  canvasControl.addEventListener('click', () => {
    const active = canvasControl.getAttribute('aria-pressed') !== 'true';
    canvasControl.setAttribute('aria-pressed', String(active));
    if (guided) {
      $(root, '.mini-panel').hidden = active;
      $(root, '.editor-body').classList.toggle('peek', active);
      canvasControl.textContent = active ? 'Resume Assistant' : 'Peek drawing';
      if (!active) $(thread, 'textarea').focus();
    } else {
      flow.style.transform = active ? 'scale(.79)' : '';
      canvasControl.textContent = active
        ? 'Reset zoom · 79%'
        : 'Fit visible drawing';
    }
  });
  const scopeNames = ['Selection', 'Whole drawing', 'New diagram'];
  const details = {
    Selection:
      'The API shape and its label. No pictures, links, notes or comments.',
    'Whole drawing':
      '3 shapes and 2 arrows, including their labels. No pictures, links, notes or comments.',
    'New diagram': 'Only the text you type. This drawing is not shared.',
  };
  let scope = 'Whole drawing';
  let started = !guided;
  thread.innerHTML = `<div class="context-chip context-display"><label>Context</label><span class="scope-label">${scope}</span></div><div class="seg" role="group" aria-label="Choose context">${scopeNames.map((name) => `<button type="button" aria-pressed="${name === scope}">${name}</button>`).join('')}</div><div class="content-card disclosure-card"><h4>${guided ? 'Choose what to share' : 'What is shared'}</h4><p class="scope-detail"></p><p class="fine">Provider: Anthropic via DiagramRoom AI.</p>${guided ? '<button class="button primary small" type="button">Use this context</button>' : ''}</div><div class="thread-scroll" role="log" aria-label="Conversation"></div><div class="row examples"><button class="button small" type="button">Explain this</button><button class="button small" type="button">Suggest improvements</button></div>`;
  const log = $(thread, '.thread-scroll');
  const card = $(thread, '.disclosure-card');
  const scopeLabel = $(thread, '.scope-label');
  const { form, input, send } = composer();
  thread.append(form);
  function update() {
    $(thread, '.scope-detail').textContent = details[scope];
    scopeLabel.textContent = scope;
    send.disabled = !started;
    if (guided) card.hidden = started;
  }
  $$(thread, '.seg button').forEach((item) =>
    item.addEventListener('click', () => {
      scope = item.textContent;
      started = !guided;
      setPressed($$(thread, '.seg button'), item);
      update();
    }),
  );
  if (guided)
    press(card, 'button', () => {
      started = true;
      update();
      input.focus();
    });
  else {
    const disclosure = button('Sharing details');
    $(thread, '.context-display').append(disclosure);
    card.hidden = true;
    disclosure.setAttribute('aria-expanded', 'false');
    disclosure.addEventListener('click', () => {
      card.hidden = !card.hidden;
      disclosure.setAttribute('aria-expanded', String(!card.hidden));
    });
  }
  $$(thread, '.examples button').forEach((item) =>
    item.addEventListener('click', () => {
      input.value =
        item.textContent === 'Explain this'
          ? 'What does this show?'
          : 'What could I improve?';
      input.focus();
    }),
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!started || !input.value.trim()) return;
    const words = input.value.trim();
    log.append(threadBubble(words));
    const message =
      scope === 'New diagram'
        ? 'I can draft a new architecture from your description without reading Orders.'
        : scope === 'Selection'
          ? 'The API receives requests and writes orders to storage. You could add a cache for frequent reads.'
          : 'The web app calls the API, which writes orders to the Order store. A cache could reduce repeated lookups.';
    log.append(threadReply(message));
    if (scope === 'New diagram' && /\b(draw|create|generate)\b/i.test(words)) {
      const proposal = node('div', 'content-card');
      proposal.innerHTML =
        '<h4>New drawing preview</h4><div class="flow"><span class="node">Client</span><span>↓</span><span class="node service">API</span><span>↓</span><span class="node data">Store</span></div><div class="row"><button type="button" class="button primary small">Create new drawing</button><button type="button" class="button small discard">Discard</button></div>';
      press(proposal, '.primary', () =>
        proposal.replaceChildren(
          node(
            'p',
            'status good',
            'Created a separate sample drawing. Orders was unchanged.',
          ),
        ),
      );
      press(proposal, '.discard', () =>
        proposal.replaceChildren(node('p', 'status', 'Draft discarded.')),
      );
      log.append(proposal);
    }
    input.value = '';
    input.focus();
    log.scrollTop = log.scrollHeight;
  });
  update();
}
function turnDemo(root, style) {
  const { thread, flow } = shell(root);
  const docked = style === 'dock';
  const turnLog = node('div', 'thread-scroll');
  turnLog.setAttribute('role', 'log');
  turnLog.setAttribute('aria-label', 'Conversation');
  thread.append(
    node('div', 'context-chip', '◎ Whole drawing · 3 shapes'),
    turnLog,
  );
  const resultType = node('select', 'field');
  resultType.setAttribute('aria-label', 'Scripted reply');
  resultType.innerHTML =
    '<option value="success">Script: answer</option><option value="error">Script: network error</option><option value="quota">Script: allowance reached</option>';
  const requestDock = node('div', 'content-card');
  requestDock.hidden = true;
  const { form, input, send } = composer(
    'Ask or describe a change',
    'What does the API do?',
  );
  thread.append(requestDock, resultType, form);
  let active = null;
  let queued = null;
  let timer;
  function show(turn, content) {
    const target = docked ? requestDock : turn.result;
    target.replaceChildren(...content);
    target.hidden = false;
  }
  function start(turn, outcome) {
    active = turn;
    send.textContent = docked ? 'Queue ↑' : 'Send ↑';
    send.disabled = !docked;
    const working = node('div', 'status');
    working.setAttribute('role', 'status');
    working.innerHTML =
      '<span class="pending-dots" aria-hidden="true"><i></i><i></i><i></i></span> &nbsp; Working on your request…';
    const stop = button('Stop');
    stop.addEventListener('click', () => complete(turn, 'cancelled'));
    show(turn, [working, stop]);
    timer = window.setTimeout(() => complete(turn, outcome), 2700);
  }
  function complete(turn, outcome) {
    if (active !== turn) return;
    window.clearTimeout(timer);
    active = null;
    send.disabled = false;
    send.textContent = 'Send ↑';
    if (docked) requestDock.hidden = true;
    turn.result.hidden = false;
    if (outcome === 'success') {
      turn.result.replaceChildren(
        threadReply(
          'The API validates incoming orders and writes them to the Order store. Add a cache only if repeated reads are expensive.',
        ),
      );
      const draw = button('Draw this');
      draw.addEventListener('click', () => {
        turn.result.append(
          node('div', 'status-box', 'Proposal: Add a cache next to the API.'),
        );
        const apply = button('Apply to drawing', 'button primary small');
        apply.addEventListener('click', () => {
          if (!$(flow, '.addition'))
            flow.append(node('span', 'node addition', 'Cache'));
          apply.replaceWith(node('p', 'status good', 'Applied to drawing'));
        });
        turn.result.append(apply);
        draw.disabled = true;
      });
      turn.result.append(draw);
    } else {
      const message =
        outcome === 'quota'
          ? 'Daily allowance reached. Try again after midnight UTC.'
          : outcome === 'cancelled'
            ? 'Stopped. Your prompt is still here.'
            : 'Connection interrupted. Your prompt is still here.';
      const status = node(
        'p',
        outcome === 'quota' ? 'status-box warn' : 'status-box error',
        message,
      );
      status.setAttribute('role', 'status');
      const retry = button('Retry');
      retry.addEventListener('click', () => {
        if (!active) start(turn, 'success');
      });
      const edit = button('Edit');
      edit.addEventListener('click', () => {
        if (active) return;
        input.value = turn.prompt;
        turn.entry.remove();
        input.focus();
      });
      const controls = node('div', 'row');
      controls.append(retry, edit);
      turn.result.replaceChildren(status, controls);
    }
    if (queued) {
      const next = queued;
      queued = null;
      if (outcome === 'success') start(next, next.outcome);
      else {
        input.value = next.prompt + (input.value ? `\n${input.value}` : '');
        next.entry.remove();
      }
    }
    turnLog.scrollTop = turnLog.scrollHeight;
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const words = input.value.trim();
    if (!words || (active && (!docked || queued))) return;
    const entry = node('div', 'thread');
    const reply = node('div', 'reply');
    const turn = {
      prompt: words,
      entry,
      result: reply,
      outcome: resultType.value,
    };
    entry.append(threadBubble(words), reply);
    turnLog.append(entry);
    input.value = '';
    input.focus();
    if (active) {
      queued = turn;
      reply.append(
        node('p', 'status', 'Queued until the current request finishes.'),
      );
      send.disabled = true;
    } else start(turn, turn.outcome);
    turnLog.scrollTop = turnLog.scrollHeight;
  });
  return () => window.clearTimeout(timer);
}
function proposalDemo(root, style) {
  const { thread, flow } = shell(root);
  const canvasPreview = style === 'canvas';
  let preview = false,
    applied = false,
    colors = true,
    legend = false,
    layout = 'Layered';
  thread.append(threadBubble('Organise the drawing and use colours by role.'));
  thread.innerHTML += `<p class="reply">I can keep the links and labels, align the services, and add a cache in the free space.</p><div class="content-card proposal-card"><h4>Suggested change</h4><p>Align 3 shapes · bring the note closer · add 1 cache.</p><div class="seg" role="group" aria-label="Layout"><button type="button" aria-pressed="true">Layered</button><button type="button" aria-pressed="false">Vertical</button></div><label class="checkbox-line"><input class="colors" type="checkbox" checked> Colour by role</label><label class="checkbox-line"><input class="legend" type="checkbox"> Include a small legend</label><div class="comparison"></div><div class="row"><button class="button small preview" type="button">${canvasPreview ? 'Preview on canvas' : 'Show after'}</button><button class="button primary small apply" type="button">Apply</button><button class="button small undo" type="button" hidden>Undo</button></div><p class="status" role="status">Nothing has changed yet.</p></div>`;
  const tidy = button('Tidy up selection');
  tidy.addEventListener('click', () => {
    preview = true;
    render();
  });
  if (canvasPreview) $(root, '.mini-canvas').insertBefore(tidy, flow);
  const compare = $(thread, '.comparison'),
    previewButton = $(thread, '.preview'),
    apply = $(thread, '.apply'),
    undo = $(thread, '.undo'),
    status = $(thread, '.status');
  // Draw a tiny before/after of the same fabricated architecture. Distinct
  // layouts keep labels and edges together; no preview mutates the source.
  function diagram(target, changed, ghost = false) {
    const marker = `${style}-${target === flow ? 'scene' : 'card'}-arrow`;
    const painted = changed && colors;
    const edge = (path, dotted = false) =>
      `<path d="${path}" fill="none" stroke="var(--ink-2)" stroke-width="1.4" ${dotted ? 'stroke-dasharray="3 4"' : `marker-end="url(#${marker})"`}/>`;
    const shape = (x, y, label, kind = '') =>
      `<g class="sketch-shape ${painted ? kind : ''}${ghost && label === 'Cache' ? ' ghost-shape' : ''}"><rect x="${x}" y="${y}" width="82" height="35" rx="7"/><text x="${x + 41}" y="${y + 22}" text-anchor="middle">${label}</text></g>`;
    const store = (x, y) =>
      `<g class="sketch-shape ${painted ? 'data' : ''}"><ellipse cx="${x + 41}" cy="${y + 18}" rx="41" ry="18"/><text x="${x + 41}" y="${y + 22}" text-anchor="middle">Order store</text></g>`;
    let drawing;
    if (!changed)
      drawing = `${edge('M85 38 L135 112')}${edge('M176 112 L176 50')}${edge('M85 125 L135 30', true)}${shape(4, 18, 'Web app')}${store(135, 12)}${shape(135, 112, 'API')}${shape(4, 108, 'Validate')}`;
    else if (layout === 'Vertical')
      drawing = `${edge('M120 37 L120 59')}${edge('M120 94 L120 121')}${edge('M161 75 L188 75')}${shape(79, 2, 'Web app')}${shape(79, 59, 'API', 'service')}${store(79, 121)}<g class="sketch-shape ${painted ? 'addition' : ''}${ghost ? ' ghost-shape' : ''}"><rect x="188" y="61" width="49" height="28" rx="6"/><text x="212" y="79" text-anchor="middle">Cache</text></g><text class="sketch-note" x="2" y="76">Validate</text>`;
    else
      drawing = `${edge('M86 35 L135 35')}${edge('M176 52 L176 113')}${edge('M135 52 L86 112')}${shape(4, 18, 'Web app')}${shape(135, 18, 'API', 'service')}${store(135, 113)}${shape(4, 112, 'Cache', 'addition')}<text class="sketch-note" x="134" y="70">Validate</text>`;
    target.innerHTML = `<svg class="sketch-preview" viewBox="0 0 240 166" role="img" aria-label="${changed ? 'After: aligned web app, API, cache and order store' : 'Before: crossing connectors and dispersed diagram objects'}"><defs><marker id="${marker}" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6" stroke="var(--ink-2)" stroke-width="1.2" fill="none"/></marker></defs><rect class="slide-outline" x="1" y="1" width="238" height="164" rx="6"/>${drawing}</svg>`;
    target.style.flexDirection = 'column';
    if (changed && legend && colors)
      target.append(
        node('small', 'fine', 'Blue service · green store · amber cache'),
      );
  }
  function render() {
    diagram(
      flow,
      applied || (preview && canvasPreview),
      preview && !applied && canvasPreview,
    );
    compare.replaceChildren();
    if (!canvasPreview) {
      const mini = node('div', 'flow');
      mini.style.background = 'var(--surface-2)';
      mini.style.borderRadius = '8px';
      compare.append(
        node(
          'p',
          'fine',
          applied ? 'Applied' : preview ? 'After (preview)' : 'Before',
        ),
        mini,
      );
      diagram(mini, preview || applied);
    } else if (preview && !applied)
      compare.append(
        node(
          'p',
          'status good',
          'Preview only. The original drawing is still saved.',
        ),
      );
    previewButton.textContent = preview
      ? 'Show before'
      : canvasPreview
        ? 'Preview on canvas'
        : 'Show after';
    previewButton.disabled = applied;
    apply.disabled = applied;
    undo.hidden = !applied;
  }
  $$(thread, '.seg button').forEach((item) =>
    item.addEventListener('click', () => {
      layout = item.textContent;
      setPressed($$(thread, '.seg button'), item);
      render();
    }),
  );
  on(thread, '.colors', 'change', (event) => {
    colors = event.target.checked;
    render();
  });
  on(thread, '.legend', 'change', (event) => {
    legend = event.target.checked;
    render();
  });
  previewButton.addEventListener('click', () => {
    preview = !preview;
    render();
  });
  apply.addEventListener('click', () => {
    applied = true;
    preview = false;
    announce(status, 'Applied to the drawing.', 'good');
    render();
  });
  undo.addEventListener('click', () => {
    applied = false;
    preview = false;
    announce(status, 'Undone. The original drawing is restored.');
    render();
  });
  render();
}
function actionsDemo(root, style) {
  const { thread } = shell(root);
  const sheet = style === 'sheet';
  const log = node('div', 'thread-scroll');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', 'Conversation');
  log.append(
    threadBubble(
      'Use the billing design as a reference and move this drawing into Architecture.',
    ),
  );
  const card = node('div', 'content-card');
  thread.append(log);
  if (sheet) {
    card.classList.add('review-sheet');
    $(root, '.demo-shell').append(card);
  } else thread.append(card);
  let reference = 'Billing overview';
  function readCard() {
    card.innerHTML = `<h4>${sheet ? 'Review reference' : 'Choose a reference'}</h4><p>Only drawings you can already open are listed. Pick one before its labels and shapes are sent to the provider.</p><label class="fine">Drawing<select class="field" aria-label="Reference drawing"><option>Billing overview</option><option>Payments sequence</option></select></label><p class="fine">Shares labels, shapes and connections to Anthropic for this request.</p><div class="row"><button class="button primary small allow" type="button">Allow this reference</button><button class="button small skip" type="button">Skip</button></div>`;
    on(card, 'select', 'change', (event) => {
      reference = event.target.value;
    });
    press(card, '.allow', () => {
      log.append(
        node('div', 'status-box ok', `Reference shared: ${reference}.`),
      );
      actionCard();
    });
    press(card, '.skip', () => {
      log.append(
        node('div', 'status-box', 'Reference skipped. No content shared.'),
      );
      actionCard();
    });
  }
  function actionCard() {
    card.innerHTML = `<h4>${sheet ? 'Review action' : 'Confirm action'}</h4><label class="fine">Proposed action<select class="field" aria-label="Proposed action"><option value="move">Move drawing</option><option value="share">Share drawing</option><option value="export">Export current drawing</option></select></label><div class="parameters"></div><div class="row"><button class="button primary small confirm" type="button">Confirm move</button><button class="button small dismiss" type="button">Cancel</button></div><p class="fine">Nothing runs until you confirm.</p>`;
    const parameters = $(card, '.parameters'),
      confirm = $(card, '.confirm');
    const actions = {
      move: {
        title: 'Confirm move',
        params:
          '<dl><dt>Drawing</dt><dd>Orders architecture</dd><dt>From</dt><dd>Designs</dd><dt>To</dt><dd>Architecture</dd></dl>',
        receipt: 'Moved Orders architecture to Architecture.',
      },
      share: {
        title: 'Review sharing',
        params:
          '<dl><dt>Drawing</dt><dd>Orders architecture</dd><dt>Recipient</dt><dd>Design review team</dd><dt>Access</dt><dd>Viewer</dd></dl>',
        receipt: 'Sharing confirmed for Design review team as Viewer.',
      },
      export: {
        title: 'Confirm export',
        params:
          '<dl><dt>Drawing</dt><dd>Orders architecture</dd><dt>Format</dt><dd>SVG</dd></dl>',
        receipt: 'Export prepared: Orders architecture.svg.',
      },
    };
    let current = 'move';
    function update() {
      parameters.innerHTML = actions[current].params;
      confirm.textContent = actions[current].title;
    }
    on(card, 'select', 'change', (event) => {
      current = event.target.value;
      update();
    });
    confirm.addEventListener('click', () => {
      if (current === 'share') {
        card.innerHTML =
          '<h4>Share drawing</h4><p>The normal Share dialog opens, already filled in.</p><dl><dt>Recipient</dt><dd>Design review team</dd><dt>Role</dt><dd>Viewer</dd></dl><div class="row"><button type="button" class="button primary small">Share with team</button><button type="button" class="button small cancel-share">Cancel</button></div>';
        press(card, '.primary', () => receipt(actions.share.receipt));
        press(card, '.cancel-share', () =>
          receipt('Sharing cancelled. No access changed.'),
        );
      } else receipt(actions[current].receipt);
    });
    press(card, '.dismiss', () =>
      receipt('Action cancelled. Nothing changed.'),
    );
    update();
  }
  function receipt(message) {
    log.append(node('div', 'status-box', message));
    card.replaceChildren(button('Try another action'));
    press(card, 'button', actionCard);
    log.scrollTop = log.scrollHeight;
  }
  readCard();
}
function historyDemo(root, style) {
  const { thread } = shell(root);
  const details = style === 'details';
  let remaining = 2,
    kept = [],
    showHistory = false;
  const header = node('div', 'compact-row');
  const history = button(details ? 'Details & history' : 'Kept (0)');
  const allowance = node('span', 'status');
  header.append(history, allowance);
  const list = node('div', 'content-card');
  list.hidden = true;
  const log = node('div', 'thread-scroll');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', 'Conversation');
  log.append(
    threadBubble('How does the API work?'),
    threadReply('It validates incoming orders and writes them to the store.'),
  );
  const { form, input, send } = composer(
    'Ask or describe a change',
    'Explain the order store.',
  );
  const retention = node('label', 'checkbox-line');
  retention.innerHTML =
    '<input type="checkbox"> Keep this exchange for 30 days';
  form.prepend(retention);
  const status = node('p', 'status');
  status.setAttribute('role', 'status');
  thread.append(header, log, status, form);
  if (details) {
    list.classList.add('review-sheet');
    $(root, '.demo-shell').append(list);
  } else header.after(list);
  let selectedToErase = null;
  function render() {
    allowance.textContent = `${remaining} of 10 left today`;
    allowance.className = `status${remaining === 0 ? ' bad' : ''}`;
    history.textContent = details
      ? `Details & history (${kept.length})`
      : `Kept (${kept.length})`;
    history.setAttribute('aria-expanded', String(showHistory));
    list.hidden = !showHistory;
    send.disabled = remaining === 0;
    if (remaining === 0)
      announce(
        status,
        'Daily allowance reached. Your draft stays here. Resets at midnight UTC.',
        'bad',
      );
    if (showHistory) {
      list.replaceChildren(
        node('h4', '', details ? 'Conversation details' : 'Kept exchanges'),
        node(
          'p',
          'fine',
          'Kept exchanges are visible only to you and erased after 30 days. Other turns are temporary.',
        ),
      );
      if (details)
        list.append(
          node(
            'p',
            'fine',
            `${remaining} of 10 requests left today. Requests with your own key count too.`,
          ),
        );
      if (!kept.length) list.append(node('p', 'muted', 'No kept exchanges.'));
      kept.forEach((item, index) => {
        const entry = node('div', 'content-card');
        entry.append(
          node('strong', '', item.prompt),
          node('p', '', item.answer),
          node('p', 'fine', 'Expires in 30 days'),
        );
        const erase = button(
          selectedToErase === index ? 'Confirm erase' : 'Erase',
          'button small danger',
        );
        erase.addEventListener('click', () => {
          if (selectedToErase === index) {
            kept.splice(index, 1);
            selectedToErase = null;
          } else selectedToErase = index;
          render();
        });
        entry.append(erase);
        list.append(entry);
      });
    }
  }
  history.addEventListener('click', () => {
    showHistory = !showHistory;
    render();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!input.value.trim() || remaining === 0) return;
    const prompt = input.value.trim(),
      answer =
        'The order store holds durable order records. The API writes a record after validation.';
    log.append(threadBubble(prompt), threadReply(answer));
    if ($(retention, 'input').checked) {
      kept.push({ prompt, answer });
      announce(status, 'This exchange is kept privately for 30 days.', 'good');
    } else announce(status, 'This exchange is temporary.');
    $(retention, 'input').checked = false;
    remaining--;
    input.value = '';
    input.focus();
    render();
    log.scrollTop = log.scrollHeight;
  });
  render();
}

const libraryCatalog = [
  {
    id: 'gateway',
    name: 'API gateway',
    source: 'Public',
    attribution: 'Sample community pack',
    art: '◇ ↗',
  },
  {
    id: 'queue',
    name: 'Message queue',
    source: 'Public',
    attribution: 'Sample community pack',
    art: '▥',
  },
  {
    id: 'database',
    name: 'Database',
    source: 'Public',
    attribution: 'Sample architecture pack',
    art: '▱',
  },
  {
    id: 'service',
    name: 'Service box',
    source: 'My library',
    attribution: 'Personal object',
    art: '▢',
  },
  {
    id: 'event',
    name: 'Event pipeline',
    source: 'Team',
    attribution: 'Architecture team',
    art: '▢ → ▢',
  },
  {
    id: 'cache',
    name: 'Cache node',
    source: 'Team',
    attribution: 'Architecture team',
    art: '▧',
  },
  {
    id: 'cloud',
    name: 'Cloud',
    source: 'Icons',
    attribution: 'Sample icons',
    art: '☁',
  },
  {
    id: 'server',
    name: 'Server',
    source: 'Icons',
    attribution: 'Sample icons',
    art: '▤',
  },
  {
    id: 'template',
    name: 'System overview',
    source: 'Templates',
    attribution: 'Sample template',
    art: '▢ → ◯',
  },
  {
    id: 'sequence',
    name: 'Order sequence',
    source: 'Templates',
    attribution: 'Sample template',
    art: '↕ ↕',
  },
];
function libraryDemo(root, style) {
  const { canvas, thread } = shell(
    root,
    style === 'palette'
      ? 'Quick insert'
      : style === 'sidebar'
        ? 'Library pane'
        : 'Insert objects',
  );
  if (style === 'palette')
    $(root, '.editor-body').classList.add('library-palette');
  const placed = node(
    'div',
    'placed',
    'Tap an item to place it here, or drag it onto the canvas.',
  );
  placed.setAttribute('role', 'status');
  canvas.insertBefore(placed, $(canvas, '.dock'));
  const saved = new Set(['service']);
  let source = style === 'palette' ? 'All' : 'My library',
    selected = null,
    teamReadOnly = false,
    stockMode = style === 'sidebar';
  const open = button(
    style === 'unified'
      ? '＋ Browse objects'
      : style === 'sidebar'
        ? '＋ From library'
        : '⌕ Quick insert',
    'button primary small',
  );
  thread.append(open);
  const browser = node('div', 'thread');
  browser.hidden = true;
  thread.append(browser);
  const sources =
    style === 'sidebar'
      ? ['My library', 'Team', 'Public']
      : ['All', 'My library', 'Team', 'Public', 'Icons', 'Templates'];
  browser.innerHTML = `<div class="library-sources" role="group" aria-label="Object source">${sources.map((name) => `<button type="button" class="button small" aria-pressed="${name === source}">${name}</button>`).join('')}</div><input class="field" type="search" aria-label="Search objects" placeholder="Search by name or pack"/><p class="library-source"></p><div class="library-list" aria-label="Object results"></div><div class="content-card selection" hidden></div><div class="row"><button class="button small stock" type="button">Stock library pane</button><button class="button small import" type="button">Try sample .excalidrawlib</button></div><div class="row stock-controls" hidden><a class="button small" href="./assets/sample.excalidrawlib" download>Export sample library</a><span class="fine">Native items · ${style === 'sidebar' ? 'Stock sidebar with extra tabs' : 'Stock personal library'}</span></div><p class="status feedback" role="status"></p>`;
  const list = $(browser, '.library-list'),
    search = $(browser, 'input'),
    selection = $(browser, '.selection'),
    feedback = $(browser, '.feedback');
  const sourceButtons = $$(browser, '.library-sources button');
  function showPlacement(item, point) {
    $(canvas, '.dropped-object')?.remove();
    if (point) {
      const bounds = canvas.getBoundingClientRect();
      const mark = node(
        'span',
        'node dropped-object',
        `${item.art} ${item.name}`,
      );
      mark.setAttribute('aria-hidden', 'true');
      const x = Math.max(
        0.12,
        Math.min(0.88, (point.x - bounds.left) / bounds.width),
      );
      const y = Math.max(
        0.1,
        Math.min(0.87, (point.y - bounds.top) / bounds.height),
      );
      mark.style.left = `${x * 100}%`;
      mark.style.top = `${y * 100}%`;
      canvas.append(mark);
    }
    placed.className = 'placed has-item';
    placed.replaceChildren(node('span', '', `${item.art} ${item.name}`));
    announce(feedback, `${item.name} placed as one editable object.`, 'good');
    const undo = button('Undo placement');
    undo.addEventListener('click', () => {
      $(canvas, '.dropped-object')?.remove();
      placed.className = 'placed';
      placed.textContent = 'Choose another item to place.';
      announce(feedback, 'Placement undone.');
    });
    placed.append(undo);
  }
  function render() {
    browser.classList.toggle('stock-mode', stockMode);
    $(browser, '.stock-controls').hidden = !stockMode;
    $(browser, '.stock').textContent =
      stockMode && style !== 'sidebar'
        ? 'Return to object discovery'
        : 'Stock library pane';
    sourceButtons.forEach((item) => {
      item.setAttribute('aria-pressed', String(item.textContent === source));
      item.hidden =
        stockMode && style !== 'sidebar' && item.textContent !== 'My library';
    });
    const terms = search.value.trim().toLowerCase();
    const filtered = libraryCatalog.filter(
      (item) =>
        (source === 'All' ||
          item.source === source ||
          (source === 'My library' && saved.has(item.id))) &&
        `${item.name} ${item.attribution}`.toLowerCase().includes(terms),
    );
    list.replaceChildren();
    $(browser, '.library-source').textContent =
      source === 'Public'
        ? 'Public sample catalog · browse and add without leaving the editor.'
        : source === 'Team'
          ? teamReadOnly
            ? 'Architecture team · viewer access'
            : 'Architecture team · shared library'
          : source === 'My library'
            ? 'Objects saved to your personal library.'
            : source === 'Icons'
              ? 'Searchable icon packs.'
              : source === 'Templates'
                ? 'Insert a reusable drawing fragment.'
                : 'Search across the available sources.';
    if (!filtered.length)
      list.append(
        node('p', 'fine', 'No matching objects. Try another search.'),
      );
    for (const item of filtered) {
      const tile = button('', 'library-item');
      tile.draggable = true;
      tile.setAttribute('aria-pressed', String(selected?.id === item.id));
      tile.setAttribute('aria-label', `${item.name}, ${item.source}`);
      tile.append(
        node('span', 'library-art', item.art),
        node('strong', '', item.name),
        node('small', '', item.attribution),
      );
      tile.addEventListener('click', () => {
        selected = item;
        if (style === 'sidebar' && source === 'My library') showPlacement(item);
        render();
      });
      tile.addEventListener('dragstart', (event) => {
        event.dataTransfer.setData('text/plain', item.id);
        event.dataTransfer.effectAllowed = 'copy';
      });
      list.append(tile);
    }
    selection.hidden = !selected;
    selection.replaceChildren();
    if (selected) {
      const item = selected;
      selection.append(
        node('h4', '', item.name),
        node('p', 'fine', `${item.source} · ${item.attribution}`),
      );
      const controls = node('div', 'row');
      const place = button('Place on drawing', 'button primary small');
      place.addEventListener('click', () => showPlacement(item));
      controls.append(place);
      if (item.source === 'Public') {
        const save = button(
          saved.has(item.id) ? 'Saved to My library' : 'Add to My library',
        );
        save.disabled = saved.has(item.id);
        save.addEventListener('click', () => {
          saved.add(item.id);
          announce(feedback, `${item.name} added to My library.`, 'good');
          render();
        });
        controls.append(save);
      }
      if (item.source === 'Team') {
        const copy = button('Save copy to My library');
        copy.addEventListener('click', () => {
          saved.add(item.id);
          announce(feedback, 'Copy saved to My library.', 'good');
          render();
        });
        const add = button(
          teamReadOnly ? 'Read-only team' : 'Add selection to Team',
        );
        add.disabled = teamReadOnly;
        add.addEventListener('click', () =>
          announce(feedback, 'Sample selection added to Team library.', 'good'),
        );
        controls.append(copy, add);
      }
      selection.append(controls);
    }
    if (source === 'Team') {
      const control = button(
        teamReadOnly ? 'Try editor access' : 'Try viewer access',
      );
      control.addEventListener('click', () => {
        teamReadOnly = !teamReadOnly;
        render();
      });
      list.append(control);
    }
  }
  sourceButtons.forEach((item) =>
    item.addEventListener('click', () => {
      source = item.textContent;
      selected = null;
      search.value = '';
      render();
    }),
  );
  search.addEventListener('input', () => {
    selected = null;
    render();
  });
  search.addEventListener('keydown', (event) => {
    if (style !== 'palette' || event.key !== 'Enter') return;
    event.preventDefault();
    const first = $(list, '.library-item');
    if (!first) return;
    first.click();
    if (selected) {
      showPlacement(selected);
    }
  });
  open.setAttribute('aria-expanded', 'false');
  open.addEventListener('click', () => {
    browser.hidden = !browser.hidden;
    open.setAttribute('aria-expanded', String(!browser.hidden));
    if (!browser.hidden) {
      render();
      search.focus();
    }
  });
  canvas.addEventListener('dragover', (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });
  canvas.addEventListener('drop', (event) => {
    event.preventDefault();
    const item = libraryCatalog.find(
      (entry) => entry.id === event.dataTransfer.getData('text/plain'),
    );
    if (item) showPlacement(item, { x: event.clientX, y: event.clientY });
  });
  press(browser, '.stock', () => {
    if (style !== 'sidebar') stockMode = !stockMode;
    source = stockMode
      ? 'My library'
      : style === 'palette'
        ? 'All'
        : 'My library';
    selected = null;
    search.value = '';
    announce(
      feedback,
      stockMode
        ? 'Stock library pane opened. Existing library format and controls are retained.'
        : 'Returned to object discovery.',
    );
    render();
  });
  press(browser, '.import', () => {
    saved.add('gateway');
    source = 'My library';
    search.value = '';
    selected = libraryCatalog[0];
    announce(
      feedback,
      'Sample Excalidraw library added to My library.',
      'good',
    );
    render();
  });
  render();
}

const featureStudies = [
  {
    id: 'tables',
    title: 'Editable tables',
    strong:
      'Native cells, edge handles, Markdown and CSV, and one undoable insertion fit the drawing model.',
    suggestion:
      'Use a small paste preview that states the inferred dimensions and leaves the ordinary paste path available.',
    mount: tablesStudy,
  },
  {
    id: 'code-blocks',
    title: 'Code blocks',
    strong:
      'Source stays portable and copyable. Syntax colours and native export serve the engineering workflow.',
    suggestion:
      'Place language, theme and a source preview together, then commit the block in one action.',
    mount: codeStudy,
  },
  {
    id: 'icon-packs',
    title: 'Icon packs',
    strong:
      'Search by name and pack, attribution, click and drag placement are already planned.',
    suggestion:
      'Use the same source filters and placement interaction as the library browser. Keep pack/category visible on each result.',
    related: 'library-a',
    mount: iconsStudy,
  },
  {
    id: 'templates',
    title: 'Templates gallery',
    strong:
      'New from template and insert into a drawing cover the two main intents, with authored previews.',
    suggestion:
      'Put the destination choice beside a large preview to make creating vs inserting explicit.',
    mount: templatesStudy,
  },
  {
    id: 'drawio',
    title: 'Draw.io import',
    strong:
      'Multi-page conversion, individual drawings, one-edit canvas insertion and a fidelity report are valuable.',
    suggestion:
      'Let the report lead with what imported successfully and group changes by page. Expandable details reveal approximations.',
    mount: drawioStudy,
  },
  {
    id: 'pdf',
    title: 'PDF import',
    strong:
      'Ordered slides, cancelable per-page progress, text search and continued access to partial work are strong.',
    suggestion:
      'Show the count of completed slides in the progress and cancellation control itself. Retain a link to those slides.',
    mount: pdfStudy,
  },
  {
    id: 'examples',
    title: 'Public examples',
    strong:
      'Public previews, download and one-time signed-in copy are useful entry points for engineers.',
    suggestion:
      'Preview the example beside the precise action and destination: copy to my workspace or download the native file.',
    mount: examplesStudy,
  },
  {
    id: 'webhooks',
    title: 'Webhook settings',
    strong:
      'Delivery history, retries, signing rotation and owner-only controls cover operating the integration.',
    suggestion:
      'Put last delivery status and Test event at the endpoint level, with a collapsible delivery timeline and retry.',
    mount: webhooksStudy,
  },
  {
    id: 'timelapse',
    title: 'Time-lapse',
    strong:
      'Saved-version fallback and journal playback, seek and speed controls are a good distinction.',
    suggestion:
      'Make named versions easy to jump to on the timeline. Label playback mode and speed without obscuring the canvas.',
    mount: timelapseStudy,
  },
  {
    id: 'github',
    title: 'GitHub app previews',
    strong:
      'One updated comment per PR, immutable source and private-repo handling make a useful review experience.',
    suggestion:
      'Show preview freshness and what changed on the current revision. Keep the private setup state neutral.',
    mount: githubStudy,
  },
  {
    id: 'offline',
    title: 'Offline folders',
    strong:
      'Keeping the hierarchy, both layouts and unavailable folder paths preserves location memory.',
    suggestion:
      'Keep cached folders in place with a quiet availability label and a clear reason for any unavailable drawing.',
    mount: offlineStudy,
  },
  {
    id: 'tidy',
    title: 'Tidy up',
    strong:
      'Routing rearrangement to the layout engine and adding native Actions and context menu entries fits the owner request.',
    suggestion:
      'Use one visual before/after, semantic colour control and single Undo for both AI and manual Tidy.',
    related: 'proposal-b',
    mount: tidyStudy,
  },
  {
    id: 'confirmations',
    title: 'Confirmation cards',
    strong:
      'One capability registry and explicit consent or confirmation for outside-scene operations set a good boundary.',
    suggestion:
      'Use the same fact-first action card across all destinations, and still open the ordinary Share dialog for sharing.',
    related: 'actions-a',
    mount: confirmationStudy,
  },
  {
    id: 'team-libraries',
    title: 'Team libraries',
    strong:
      'Native sidebar tab, team templates, scope and read-only after downgrade reuse the library model.',
    suggestion:
      'Show Team in the source row beside My library and Public with write access explained before a save.',
    related: 'library-a',
    mount: teamStudy,
  },
];
function featureStatus(root) {
  const status = node('p', 'status');
  status.setAttribute('role', 'status');
  root.append(status);
  return status;
}
function tablesStudy(root) {
  root.innerHTML =
    '<p class="fine">Pasted CSV · 3 rows × 2 columns</p><table><thead><tr><th>Service</th><th>Owner</th></tr></thead><tbody><tr><td>API</td><td>Platform</td></tr><tr><td>Store</td><td>Data</td></tr></tbody></table><label class="checkbox-line"><input type="checkbox" checked> Use first row as header</label><div class="row"><button type="button" class="button primary small">Insert table</button><button type="button" class="button small">Paste as text</button></div>';
  const status = featureStatus(root);
  on(root, 'input', 'change', (event) => {
    $$(root, 'th').forEach(
      (item) =>
        (item.style.background = event.target.checked
          ? 'var(--accent-soft)'
          : 'var(--surface-solid)'),
    );
  });
  const [insert, paste] = $$(root, 'button');
  insert.addEventListener('click', () =>
    announce(status, 'Inserted editable table in one step.', 'good'),
  );
  paste.addEventListener('click', () =>
    announce(status, 'Pasted as ordinary text.'),
  );
}
function codeStudy(root) {
  root.innerHTML =
    '<div class="row"><label class="fine">Language <select class="field language"><option>TypeScript</option><option>Python</option><option>SQL</option></select></label><label class="fine">Code theme <select class="field code-theme"><option>Follow app</option><option>Light</option><option>Dark</option></select></label></div><pre></pre><button class="button primary small" type="button">Insert code block</button>';
  const code = $(root, 'pre'),
    status = featureStatus(root);
  const examples = {
    TypeScript: 'const order = await store.save(input);\nreturn order.id;',
    Python: 'order = store.save(payload)\nreturn order.id',
    SQL: "SELECT id, total\nFROM orders\nWHERE status = 'paid';",
  };
  function refresh() {
    code.textContent = examples[$(root, '.language').value];
    const themeValue = $(root, '.code-theme').value;
    code.style.background =
      themeValue === 'Dark'
        ? '#26282e'
        : themeValue === 'Light'
          ? '#ffffff'
          : '';
    code.style.color =
      themeValue === 'Dark'
        ? '#b4beff'
        : themeValue === 'Light'
          ? '#2433a8'
          : '';
  }
  $$(root, 'select').forEach((item) =>
    item.addEventListener('change', refresh),
  );
  press(root, 'button', () =>
    announce(
      status,
      'Inserted a portable block. Source is available for editing.',
      'good',
    ),
  );
  refresh();
}
function iconsStudy(root) {
  root.innerHTML =
    '<input class="field" type="search" aria-label="Find icon" placeholder="Search icons"/><div class="seg"><button type="button" aria-pressed="true">All packs</button><button type="button" aria-pressed="false">Generic</button><button type="button" aria-pressed="false">Cloud</button></div><div class="mini-gallery"></div>';
  const gallery = $(root, '.mini-gallery'),
    status = featureStatus(root);
  let pack = 'All packs';
  const icons = [
    ['Server', 'Generic', '▤'],
    ['Database', 'Generic', '▱'],
    ['Cloud', 'Cloud', '☁'],
  ];
  function render() {
    gallery.replaceChildren();
    icons
      .filter(
        (item) =>
          (pack === 'All packs' || item[1] === pack) &&
          item[0].toLowerCase().includes($(root, 'input').value.toLowerCase()),
      )
      .forEach((item) => {
        const tile = button('');
        tile.append(
          node('span', '', item[2]),
          node('strong', '', item[0]),
          node('small', 'fine', item[1]),
        );
        tile.addEventListener('click', () =>
          announce(status, `${item[0]} inserted from ${item[1]}.`, 'good'),
        );
        gallery.append(tile);
      });
  }
  $$(root, '.seg button').forEach((item) =>
    item.addEventListener('click', () => {
      pack = item.textContent;
      setPressed($$(root, '.seg button'), item);
      render();
    }),
  );
  on(root, 'input', 'input', render);
  render();
}
function templatesStudy(root) {
  root.innerHTML =
    '<div class="mini-gallery"><button class="button" type="button"><span>▢ → ▢</span> System design</button><button class="button" type="button"><span>↕ ↕</span> Sequence</button><button class="button" type="button"><span>◇ → ◯</span> Flowchart</button></div><div class="content-card"><h4 class="template-title">System design</h4><p>Sample template preview</p><label class="fine">Destination<select class="field"><option>Create new drawing</option><option>Insert into current drawing</option></select></label></div><button class="button primary small" type="button">Create new drawing</button>';
  let chosenTitle = 'System design';
  const status = featureStatus(root);
  $$(root, '.mini-gallery button').forEach((item, index) =>
    item.addEventListener('click', () => {
      chosenTitle = ['System design', 'Sequence', 'Flowchart'][index];
      $(root, '.template-title').textContent = chosenTitle;
      setPressed($$(root, '.mini-gallery button'), item);
    }),
  );
  const action = $(root, '.primary');
  on(root, 'select', 'change', (event) => {
    action.textContent = event.target.value;
  });
  action.addEventListener('click', () =>
    announce(
      status,
      `${chosenTitle}: ${$(root, 'select').value === 'Create new drawing' ? 'new drawing in current folder' : 'inserted in current drawing'}.`,
      'good',
    ),
  );
}
function drawioStudy(root) {
  root.innerHTML =
    '<div class="content-card"><h4>Imported architecture.drawio</h4><p class="status good">2 pages imported · 18 shapes · 12 connections</p><details class="disclosure"><summary>Page 1: Gateway · 2 approximations</summary><p>One specialised stencil uses a labelled placeholder. One connector was simplified.</p></details><details class="disclosure"><summary>Page 2: Billing · 1 approximation</summary><p>One unsupported icon uses a generic shape.</p></details></div><button class="button primary small" type="button">Open Gateway</button>';
  const status = featureStatus(root);
  press(root, 'button', () =>
    announce(
      status,
      'Opened Gateway. Billing remains in the import folder.',
      'good',
    ),
  );
}
function pdfStudy(root) {
  root.innerHTML =
    '<div class="content-card"><h4>Importing design-notes.pdf</h4><p class="progress-label">0 of 5 slides added</p><div class="bar"><span style="width:0%"></span></div><div class="row"><button type="button" class="button primary small start">Start import</button><button type="button" class="button small stop" disabled>Stop import</button></div></div>';
  const status = featureStatus(root),
    start = $(root, '.start'),
    stop = $(root, '.stop');
  let count = 0,
    timer;
  function update() {
    $(root, '.progress-label').textContent = `${count} of 5 slides added`;
    $(root, '.bar span').style.width = `${count * 20}%`;
    stop.textContent = `Stop · keep ${count} slides`;
  }
  function finish(stopped) {
    clearInterval(timer);
    stop.disabled = true;
    start.disabled = false;
    start.textContent = 'Start again';
    announce(
      status,
      stopped
        ? `Stopped. ${count} slides remain in the drawing.`
        : 'All 5 slides are ready.',
      'good',
    );
    const link = button('View added slides');
    link.addEventListener('click', () =>
      announce(
        status,
        `Slide outline: ${Array.from({ length: count }, (_, i) => i + 1).join(', ') || 'No slides'}.`,
      ),
    );
    status.after(link);
  }
  start.addEventListener('click', () => {
    count = 0;
    update();
    start.disabled = true;
    stop.disabled = false;
    status.textContent = 'Importing locally…';
    const old = status.nextElementSibling;
    if (old) old.remove();
    timer = setInterval(() => {
      count++;
      update();
      if (count === 5) finish(false);
    }, 680);
  });
  stop.addEventListener('click', () => finish(true));
  return () => clearInterval(timer);
}
function examplesStudy(root) {
  root.innerHTML =
    '<div class="content-card"><h4>Order processing</h4><div class="flow" style="flex-direction:row"><span class="node">Client</span><span>→</span><span class="node service">API</span><span>→</span><span class="node data">Store</span></div><label class="fine">Copy destination<select class="field"><option>My drawings</option><option>Architecture folder</option></select></label></div><div class="row"><button type="button" class="button primary small">Make a copy</button><button type="button" class="button small">Download .excalidraw</button></div>';
  const status = featureStatus(root);
  const [copy, download] = $$(root, 'button');
  copy.addEventListener('click', () =>
    announce(status, `Sample copied to ${$(root, 'select').value}.`, 'good'),
  );
  download.addEventListener('click', () =>
    announce(status, 'Sample native drawing export selected.'),
  );
}
function webhooksStudy(root) {
  root.innerHTML =
    '<div class="content-card"><div class="compact-row"><h4>Orders integration</h4><span class="status good state">● Delivered</span></div><p class="fine">Last event: drawing.updated · 4 min ago</p><div class="row"><button class="button small test" type="button">Test event</button><button class="button small fail" type="button">Simulate failure</button></div><details class="disclosure"><summary>Delivery history</summary><p class="events">12:04 · drawing.updated · 200 OK</p><button class="button small retry" type="button" disabled>Retry failed delivery</button></details></div>';
  const status = featureStatus(root),
    state = $(root, '.state'),
    events = $(root, '.events'),
    retry = $(root, '.retry');
  press(root, '.test', () => {
    announce(status, 'Test event delivered · 200 OK.', 'good');
    state.textContent = '● Delivered';
    state.className = 'status good state';
    events.textContent = '12:08 · test · 200 OK';
    retry.disabled = true;
  });
  press(root, '.fail', () => {
    announce(status, 'Delivery failed. Scheduled retry in 1 minute.', 'bad');
    state.textContent = '● Retrying';
    state.className = 'status bad state';
    events.textContent = '12:09 · drawing.updated · 503';
    retry.disabled = false;
    $(root, 'details').open = true;
  });
  retry.addEventListener('click', () => {
    announce(status, 'Redelivered · 200 OK.', 'good');
    state.textContent = '● Delivered';
    state.className = 'status good state';
    retry.disabled = true;
    events.textContent = '12:10 · drawing.updated · 200 OK';
  });
}
function timelapseStudy(root) {
  root.innerHTML =
    '<div class="content-card"><div class="compact-row"><h4>Drawing replay</h4><span class="fine">Saved versions</span></div><div class="flow" style="flex-direction:row"><span class="node">Web app</span><span>→</span><span class="node service">API</span><span class="replay-extra"></span></div><input class="field" type="range" min="0" max="2" value="0" aria-label="Replay position"/><div class="timeline"><button class="button small" type="button">Initial</button><button class="button small" type="button">Storage</button><button class="button small" type="button">Cache</button></div><div class="row"><button type="button" class="button primary small play">Play</button><label class="fine">Speed <select class="field"><option value="1000">1×</option><option value="500">2×</option><option value="250">4×</option></select></label></div></div>';
  const status = featureStatus(root),
    range = $(root, 'input'),
    play = $(root, '.play');
  let timer;
  function restore() {
    const at = Number(range.value);
    $(root, '.replay-extra').textContent =
      at === 0 ? '' : at === 1 ? '→ Store' : '→ Store + Cache';
    announce(
      status,
      `Version ${at + 1} of 3: ${['Initial', 'Storage', 'Cache'][at]}`,
    );
    setPressed($$(root, '.timeline button'), $$(root, '.timeline button')[at]);
  }
  function pause() {
    clearInterval(timer);
    timer = undefined;
    play.textContent = 'Play';
  }
  $$(root, '.timeline button').forEach((item, index) =>
    item.addEventListener('click', () => {
      pause();
      range.value = String(index);
      restore();
    }),
  );
  range.addEventListener('input', () => {
    pause();
    restore();
  });
  play.addEventListener('click', () => {
    if (timer) {
      pause();
      return;
    }
    if (Number(range.value) === 2) {
      range.value = '0';
      restore();
    }
    play.textContent = 'Pause';
    timer = setInterval(
      () => {
        range.value = String(Number(range.value) + 1);
        restore();
        if (range.value === '2') pause();
      },
      Number($(root, 'select').value),
    );
  });
  restore();
  return pause;
}
function githubStudy(root) {
  root.innerHTML =
    '<div class="content-card"><div class="compact-row"><h4>Architecture preview</h4><span class="status good freshness">Current</span></div><p class="fine">Revision 2 · Orders design</p><div class="flow" style="flex-direction:row"><span class="node">Web</span><span>→</span><span class="node service">API</span><span class="node addition new-node">Cache</span></div><div class="row"><button type="button" class="button small" aria-pressed="true">After</button><button type="button" class="button small" aria-pressed="false">Before</button><button type="button" class="button small private">Private setup</button></div></div>';
  const status = featureStatus(root),
    buttons = $$(root, '.row button');
  buttons[0].addEventListener('click', () => {
    $(root, '.new-node').hidden = false;
    setPressed(buttons.slice(0, 2), buttons[0]);
    announce(status, 'Current revision: one cache added.', 'good');
  });
  buttons[1].addEventListener('click', () => {
    $(root, '.new-node').hidden = true;
    setPressed(buttons.slice(0, 2), buttons[1]);
    announce(status, 'Previous revision: cache not yet present.');
  });
  buttons[2].addEventListener('click', () => {
    announce(
      status,
      'Connect this repository to enable diagram previews. No private drawing details are shown.',
    );
    $(root, '.freshness').textContent = 'Setup needed';
  });
}
function offlineStudy(root) {
  root.innerHTML =
    '<div class="content-card"><div class="compact-row"><h4>Architecture</h4><span class="status bad connection">● Offline</span></div><div class="seg"><button type="button" aria-pressed="true">Tiles</button><button type="button" aria-pressed="false">List</button></div><div class="folders mini-gallery"><button class="button" type="button">📁 Orders <small>1 kept drawing</small></button><button class="button" type="button">📁 Billing <small>Not kept</small></button></div><button type="button" class="button small reconnect">Reconnect</button></div>';
  const status = featureStatus(root),
    folderButtons = $$(root, '.folders button');
  let online = false;
  folderButtons[0].addEventListener('click', () =>
    announce(status, 'Orders architecture is available offline.', 'good'),
  );
  folderButtons[1].addEventListener('click', () =>
    announce(
      status,
      online
        ? 'Billing opened.'
        : 'Billing is not available offline. Reconnect to open its drawings.',
    ),
  );
  press(root, '.reconnect', () => {
    online = !online;
    $(root, '.connection').textContent = online ? '● Online' : '● Offline';
    $(root, '.connection').className = online
      ? 'status good connection'
      : 'status bad connection';
    $(root, '.reconnect').textContent = online ? 'Go offline' : 'Reconnect';
    announce(
      status,
      online
        ? 'Folder tree refreshed.'
        : 'Kept folder paths are still available.',
    );
  });
  $$(root, '.seg button').forEach((item, index) =>
    item.addEventListener('click', () => {
      setPressed($$(root, '.seg button'), item);
      $(root, '.folders').style.gridTemplateColumns = index
        ? '1fr'
        : 'repeat(2,minmax(0,1fr))';
    }),
  );
}
function tidyStudy(root) {
  root.innerHTML =
    '<div class="content-card"><h4>Selection actions</h4><div class="row"><button type="button" class="button small tidy">Tidy up</button><button type="button" class="button small menu">Canvas menu</button></div><div class="flow tidy-result" style="flex-direction:row"><span class="node">Store</span><span>↖</span><span class="node">API</span><span>↙</span><span class="node">Web</span></div><div class="row"><button class="button primary small apply" type="button" disabled>Apply layout</button><button class="button small undo" type="button" hidden>Undo</button></div></div>';
  const status = featureStatus(root),
    apply = $(root, '.apply'),
    undo = $(root, '.undo'),
    flow = $(root, '.tidy-result');
  const before = flow.innerHTML;
  function preview() {
    flow.innerHTML =
      '<span class="node">Web</span><span>→</span><span class="node service">API</span><span>→</span><span class="node data">Store</span>';
    announce(status, 'Layout preview: align and reroute. Nothing saved yet.');
    apply.disabled = false;
  }
  press(root, '.tidy', preview);
  press(root, '.menu', () => {
    $(root, '.menu').textContent = 'Tidy up selection · Alt+T';
    preview();
  });
  apply.addEventListener('click', () => {
    announce(status, 'Tidy applied in one edit.', 'good');
    apply.disabled = true;
    undo.hidden = false;
  });
  undo.addEventListener('click', () => {
    flow.innerHTML = before;
    undo.hidden = true;
    announce(status, 'Original arrangement restored.');
  });
}
function confirmationStudy(root) {
  root.innerHTML =
    '<div class="content-card"><h4>Rename drawing</h4><dl><dt>Current name</dt><dd>Orders architecture</dd><dt>New name</dt><dd>Order service overview</dd><dt>Workspace</dt><dd>Architecture</dd></dl><div class="row"><button class="button primary small" type="button">Confirm rename</button><button class="button small cancel" type="button">Cancel</button></div></div>';
  const status = featureStatus(root);
  press(root, '.primary', () =>
    announce(status, 'Renamed Order service overview.', 'good'),
  );
  press(root, '.cancel', () => announce(status, 'No changes made.'));
}
function teamStudy(root) {
  root.innerHTML =
    '<div class="seg"><button type="button" aria-pressed="false">My library</button><button type="button" aria-pressed="true">Team</button><button type="button" aria-pressed="false">Public</button></div><div class="content-card"><h4>Architecture team</h4><p class="team-message">Team library · editor access</p><div class="row"><button type="button" class="button primary small add">Add selection to team library</button><button type="button" class="button small access">Try viewer access</button></div></div>';
  const status = featureStatus(root),
    add = $(root, '.add');
  let readonly = false,
    source = 'Team';
  function update() {
    add.disabled = source === 'Team' && readonly;
    add.textContent =
      source === 'Team'
        ? 'Add selection to team library'
        : source === 'My library'
          ? 'Add selection to My library'
          : 'Browse public sample';
    $(root, '.team-message').textContent =
      source === 'Team'
        ? `Team library · ${readonly ? 'viewer, read-only' : 'editor access'}`
        : source;
  }
  $$(root, '.seg button').forEach((item) =>
    item.addEventListener('click', () => {
      source = item.textContent;
      setPressed($$(root, '.seg button'), item);
      update();
    }),
  );
  press(root, '.access', () => {
    readonly = !readonly;
    $(root, '.access').textContent = readonly
      ? 'Try editor access'
      : 'Try viewer access';
    update();
  });
  add.addEventListener('click', () =>
    announce(
      status,
      source === 'Public'
        ? 'Public sample is ready to browse.'
        : `Selection saved to ${source}.`,
      'good',
    ),
  );
}

function renderFinding(group, host) {
  const section = node('section', 'finding');
  section.id = group.id;
  const head = node('div', 'finding-head');
  const intro = node('div');
  intro.append(node('h3', '', group.title), node('p', '', group.finding));
  head.append(intro, node('span', 'impact', group.impact));
  section.append(head);
  const grid = node(
    'div',
    `option-grid${group.choices.length === 3 ? ' three' : ''}`,
  );
  section.append(grid);
  group.choices.forEach((choice) => {
    const card = node('article', 'option');
    card.id = choice.id;
    const heading = node('div', 'option-head');
    const texts = node('div');
    texts.append(node('strong', '', choice.name), node('p', '', choice.trade));
    if (choice.id === group.pick)
      texts.append(node('span', 'choice-mark', 'Designer pick'));
    const expand = button('Expand', 'button small quiet expand-option');
    expand.setAttribute('aria-expanded', 'false');
    expand.addEventListener('click', () => {
      const opened = card.classList.toggle('expanded');
      expand.textContent = opened ? 'Compare' : 'Expand';
      expand.setAttribute('aria-expanded', String(opened));
      card.scrollIntoView({ block: 'start' });
    });
    heading.append(texts, expand);
    const demo = node('div', 'demo'),
      guide = node('p', 'demo-guidance', choice.guide),
      mount = node('div', 'demo-shell');
    demo.append(guide, mount);
    const actions = node('div', 'option-actions');
    const reset = button('Reset', 'button small quiet'),
      pick = button('Choose this', 'button small');
    pick.setAttribute('aria-pressed', 'false');
    pick.dataset.choice = choice.id;
    actions.append(reset, pick);
    card.append(heading, demo, actions);
    grid.append(card);
    function start() {
      const cleanup = resets.get(choice.id);
      if (cleanup) cleanup();
      mount.replaceChildren();
      const next = group.mount(mount, choice.style);
      resets.set(choice.id, next);
    }
    reset.addEventListener('click', start);
    pick.addEventListener('click', () => {
      chosen.set(group.id, choice.id);
      refreshChoices();
    });
    start();
  });
  host.append(section);
}
function renderFeature(study, host) {
  const article = node('article', 'feature');
  article.id = `feature-${study.id}`;
  article.append(node('h3', '', study.title));
  const strong = node('p');
  strong.append(
    node('strong', '', 'Strong: '),
    document.createTextNode(study.strong),
  );
  const suggestion = node('p');
  suggestion.append(
    node('strong', '', 'Try: '),
    document.createTextNode(study.suggestion),
  );
  article.append(strong, suggestion);
  const surface = node('div', 'feature-surface');
  let cleanup = study.mount(surface);
  article.append(surface);
  const row = node('div', 'row');
  const pick = button('Choose this refinement');
  pick.dataset.choice = `feature-${study.id}`;
  pick.setAttribute('aria-pressed', 'false');
  pick.addEventListener('click', () => {
    chosen.set(study.id, `feature-${study.id}`);
    refreshChoices();
  });
  const reset = button('Reset', 'button small quiet');
  reset.addEventListener('click', () => {
    if (cleanup) cleanup();
    surface.replaceChildren();
    cleanup = study.mount(surface);
  });
  row.append(reset, pick);
  if (study.related) {
    const link = node('a', 'button small quiet', 'Compare main alternatives');
    link.href = `#${study.related}`;
    row.append(link);
  }
  article.append(row);
  host.append(article);
}
const chatHost = $(document, '#chat-reviews'),
  libraryHost = $(document, '#library-reviews'),
  featureHost = $(document, '#feature-reviews');
options.forEach((group) =>
  renderFinding(group, group.id === 'objects' ? libraryHost : chatHost),
);
featureStudies.forEach((study) => renderFeature(study, featureHost));
const decisionBoard = $(document, '#decision-board');
function refreshChoices() {
  const selected = new Set(chosen.values());
  $$(document, '[data-choice]').forEach((item) => {
    const isChosen = selected.has(item.dataset.choice);
    item.setAttribute('aria-pressed', String(isChosen));
    item.textContent = isChosen
      ? 'Chosen ✓'
      : item.dataset.choice.startsWith('feature-')
        ? 'Choose this refinement'
        : 'Choose this';
  });
  $$(decisionBoard, 'select').forEach((item) => {
    item.value = chosen.get(item.dataset.group) || '';
  });
}
function decisionRow(id, title, list, pick) {
  const row = node('div', 'decision-row');
  const label = node('strong', '', title);
  const select = node('select', 'field');
  select.dataset.group = id;
  select.setAttribute('aria-label', `Decision for ${title}`);
  select.append(new Option('Undecided', ''));
  list.forEach((item) => select.append(new Option(item.name, item.id)));
  select.addEventListener('change', () => {
    if (select.value) chosen.set(id, select.value);
    else chosen.delete(id);
    refreshChoices();
  });
  const advice = node('span', '', `Designer pick: ${pick}`);
  row.append(label, select, advice);
  decisionBoard.append(row);
}
options.forEach((group) =>
  decisionRow(
    group.id,
    group.title,
    group.choices,
    group.choices.find((choice) => choice.id === group.pick).name,
  ),
);
featureStudies.forEach((study) =>
  decisionRow(
    study.id,
    study.title,
    [
      { id: `feature-${study.id}`, name: 'Try the refinement' },
      { id: `keep-${study.id}`, name: 'Keep the planned UI' },
    ],
    'Try the refinement',
  ),
);
press(document, '#copy-decisions', async () => {
  const lines = ['DiagramRoom editor design review'];
  options.forEach((group) => {
    const selection = group.choices.find(
      (choice) => choice.id === chosen.get(group.id),
    );
    lines.push(`${group.title}: ${selection?.name || 'Undecided'}`);
  });
  featureStudies.forEach((study) =>
    lines.push(
      `${study.title}: ${chosen.get(study.id) === `feature-${study.id}` ? 'Try the refinement' : chosen.get(study.id) === `keep-${study.id}` ? 'Keep the planned UI' : 'Undecided'}`,
    ),
  );
  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    announce($(document, '#copy-status'), 'Picks copied.', 'good');
  } catch {
    const fallback = node('textarea', 'field');
    fallback.value = lines.join('\n');
    fallback.setAttribute('aria-label', 'Your picks');
    $(document, '#copy-status').after(fallback);
    fallback.focus();
    fallback.select();
    announce($(document, '#copy-status'), 'Select and copy your picks.');
  }
});
