/* global document, matchMedia, fetch, Option, setTimeout */

const $ = (id) => document.getElementById(id);
const canvas = $('canvas');
const panel = $('panel');
const content = $('panel-content');
const footer = $('panel-footer');
const search = $('search');
const teamName = 'Architecture team';
const personalSeed = { id: 'service', name: 'Service', art: '' };
const teamSeed = { id: 'team-db', name: 'Team database', art: 'database' };
const selectedShape = { id: 'orders', name: 'Orders API', art: '' };
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
let scenario = 'normal';
let myItems = [personalSeed];
let teamItems = [teamSeed];
let tab = 'my';
let packId = null;
let destination = 'my';
let catalog = null;
let catalogState = 'idle';
let catalogRequest = 0;
let failurePending = false;
let placed = [];
let redo = [];
let placementId = 0;
let drag = null;
let suppressClick = false;
let selected = false;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(label, className, action) {
  const item = element('button', className, label);
  item.type = 'button';
  item.addEventListener('click', action);
  return item;
}
function art(item) {
  return element('span', `object-art ${item.art}`);
}
function access() {
  if (scenario === 'viewer') return 'viewer access';
  if (scenario === 'downgraded') return 'read-only plan';
  return 'writer access';
}
function canSaveTeam() {
  return (
    scenario !== 'viewer' && scenario !== 'downgraded' && scenario !== 'offline'
  );
}
function teamReason() {
  if (scenario === 'viewer')
    return 'Viewers can use team objects, but cannot save to the team library.';
  if (scenario === 'downgraded')
    return 'This workspace’s plan allows using existing team objects. Upgrade to save new ones.';
  return 'Team saves need a connection.';
}
function matches(item, query) {
  return item.name.toLowerCase().includes(query);
}
function showNotice(message, undoAction = false) {
  $('notice-text').textContent = message;
  $('notice-undo').hidden = !undoAction;
  $('notice').hidden = false;
}
function hideNotice() {
  $('notice').hidden = true;
}
function closeMenus() {
  $('insert-menu').hidden = $('slash-menu').hidden = true;
  $('insert').setAttribute('aria-expanded', 'false');
  $('slash').setAttribute('aria-expanded', 'false');
}
function showMenu(id, trigger) {
  const wasOpen = !$(id).hidden;
  closeMenus();
  hideNotice();
  if (!wasOpen) {
    $(id).hidden = false;
    $(trigger).setAttribute('aria-expanded', 'true');
  }
}
function openLibrary(nextTab = 'my') {
  closeMenus();
  hideNotice();
  panel.hidden = false;
  setTab(nextTab);
}
function closeLibrary() {
  panel.hidden = true;
}
function setTab(nextTab) {
  tab = nextTab;
  packId = null;
  search.value = '';
  const names = { my: 'My library', public: 'Public', team: 'Team library' };
  $('search-wrap').hidden = !names[tab];
  search.placeholder = `Search ${names[tab] || ''}`;
  search.setAttribute('aria-label', search.placeholder);
  for (const trigger of panel.querySelectorAll('[role="tab"]')) {
    trigger.setAttribute('aria-selected', String(trigger.dataset.tab === tab));
  }
  content.setAttribute('aria-labelledby', `tab-${tab}`);
  renderPanel();
  content.scrollTop = 0;
  if (tab === 'public' && catalogState === 'idle' && scenario !== 'offline')
    void loadCatalog();
}
async function loadCatalog() {
  const request = ++catalogRequest;
  catalogState = 'loading';
  renderPanel();
  try {
    if (failurePending) {
      failurePending = false;
      throw new Error('Simulated mirror failure');
    }
    // This relative, fabricated catalog is the static counterpart of the
    // same-origin /api/library-catalog response. There is no upstream fetch.
    const response = await fetch('./assets/catalog.json');
    if (!response.ok) throw new Error('Catalog unavailable');
    const data = await response.json();
    if (request !== catalogRequest) return;
    catalog = data.packs;
    catalogState = 'ready';
  } catch {
    if (request !== catalogRequest) return;
    catalogState = 'error';
  }
  if (tab === 'public') renderPanel();
}
function addItems(items, target) {
  if (target === 'team' && !canSaveTeam()) return;
  const collection = target === 'team' ? teamItems : myItems;
  const additions = items.filter(
    (item) => !collection.some((saved) => saved.id === item.id),
  );
  collection.push(...additions);
  const name = target === 'team' ? teamName : 'My library';
  const message =
    additions.length === 1
      ? `${additions[0].name} added to ${name}.`
      : `${additions.length} objects added to ${name}.`;
  showNotice(additions.length ? message : `Already in ${name}.`);
  renderPanel();
}
function objectGrid(items, source) {
  const grid = element('div', 'object-grid');
  for (const item of items) {
    const card = $('object-template').content.firstElementChild.cloneNode(true);
    const preview = card.querySelector('.object-preview');
    preview.replaceChildren(art(item));
    preview.setAttribute('aria-label', `Place ${item.name}`);
    preview.title = `Tap or drag to place ${item.name}`;
    preview.addEventListener('click', () => {
      if (!suppressClick) placeByTap(item);
    });
    preview.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') startDrag(event, item);
    });
    const handle = card.querySelector('.drag-handle');
    handle.setAttribute('aria-label', `Drag ${item.name}`);
    handle.addEventListener('pointerdown', (event) => startDrag(event, item));
    handle.addEventListener('click', () => {
      if (!suppressClick) placeByTap(item);
    });
    card.querySelector('.object-name').textContent = item.name;
    const actions = card.querySelector('.object-actions');
    if (source === 'public') {
      card.classList.add('public-card');
      const collection = destination === 'team' ? teamItems : myItems;
      const saved = collection.some((existing) => existing.id === item.id);
      const add = button(saved ? 'Added ✓' : 'Add', 'secondary', () =>
        addItems([item], destination),
      );
      add.setAttribute(
        'aria-label',
        `Add ${item.name} to ${destination === 'team' ? 'Team' : 'My library'}`,
      );
      add.disabled = saved || (destination === 'team' && !canSaveTeam());
      actions.append(add);
    } else if (source === 'team') {
      const saved = myItems.some((existing) => existing.id === item.id);
      const add = button(
        saved ? 'In My library ✓' : 'Copy to My library',
        'text-action',
        () => addItems([item], 'my'),
      );
      add.disabled = saved;
      actions.append(add);
    }
    grid.append(card);
  }
  return grid;
}
function empty(title, body, actionLabel, action) {
  const state = element('div', 'empty-state');
  state.append(element('h2', '', title), element('p', '', body));
  if (actionLabel) state.append(button(actionLabel, 'primary', action));
  return state;
}
function section(title, items, source, query) {
  const filtered = items.filter((item) => matches(item, query));
  if (query && !filtered.length) return;
  const heading = element('div', 'group-heading');
  heading.append(element('h2', '', title));
  if (title === 'Personal Library') {
    const nativeControls = element('details', 'native-controls');
    const summary = element('summary', '', '⋯');
    summary.setAttribute('aria-label', 'Library menu');
    const menu = element('div', 'native-menu chrome');
    menu.append(
      element('p', '', 'Existing Library menu'),
      ...[
        'Load library',
        'Export library',
        'Remove selected items',
        'Publish library',
      ].map((label) => element('span', '', label)),
    );
    nativeControls.append(summary, menu);
    heading.append(nativeControls);
  }
  content.append(heading);
  if (filtered.length) content.append(objectGrid(filtered, source));
  else
    content.append(
      element('p', '', query ? 'No matching objects.' : 'No items added yet…'),
    );
}
function renderMy(query) {
  if (!myItems.length && !selected) {
    content.append(
      empty(
        'No items added yet…',
        'Select an object on the drawing to add it here, or browse the public catalog.',
        'Browse Public',
        () => setTab('public'),
      ),
    );
  } else {
    if (selected)
      content.append(
        button('Add selection to My library', 'secondary', () =>
          addItems([selectedShape], 'my'),
        ),
      );
    if (query && !myItems.some((item) => matches(item, query)))
      content.append(empty('No matching objects', 'Try another object name.'));
    section(
      'Personal Library',
      myItems.filter((item) => !item.pack),
      'my',
      query,
    );
    section(
      'Excalidraw Library',
      myItems.filter((item) => item.pack),
      'my',
      query,
    );
  }
  const browseRow = element('div', 'browse-row');
  if (myItems.length || selected)
    browseRow.append(
      button('Browse Public', 'primary', () => setTab('public')),
    );
  const secondary = button('Browse libraries ↗', 'browse-link', () =>
    showNotice(
      'In the editor, this stock link opens libraries.excalidraw.com in another tab. This review keeps you here.',
    ),
  );
  browseRow.append(secondary);
  footer.append(
    browseRow,
    element(
      'span',
      '',
      scenario === 'offline'
        ? 'Library offline · saved on this device'
        : 'Library synced',
    ),
  );
}
function renderTeam(query) {
  if (scenario === 'offline') {
    content.append(
      empty(
        'Team library is offline',
        'Connect to access the team library. Your saved personal objects are still available.',
        'Open My library',
        () => setTab('my'),
      ),
    );
    return;
  }
  content.append(element('p', 'access', `${teamName} · ${access()}`));
  const save = button('Add selection to Team', 'secondary', () =>
    addItems([selectedShape], 'team'),
  );
  save.disabled = !canSaveTeam() || !selected;
  content.append(save);
  if (!canSaveTeam()) content.append(element('p', 'banner', teamReason()));
  else if (!selected)
    content.append(
      element('p', '', 'Select an object on the drawing to save it here.'),
    );
  if (query && !teamItems.some((item) => matches(item, query)))
    content.append(empty('No matching objects', 'Try another object name.'));
  section('Team library', teamItems, 'team', query);
  footer.append(element('span', '', 'Tap or drag a team object to place it.'));
}
function destinationPicker() {
  const label = element('label', 'destination', 'Add to');
  const select = element('select');
  select.setAttribute('aria-label', 'Add to library');
  select.append(new Option('My library', 'my'), new Option(teamName, 'team'));
  select.options[1].disabled = !canSaveTeam();
  select.value = destination;
  select.addEventListener('change', () => {
    destination = select.value;
    renderPanel();
  });
  label.append(select);
  return label;
}
function renderPublic(query) {
  if (scenario === 'offline') {
    content.append(
      empty(
        'Public catalog is offline',
        'Your saved objects are still available in My library.',
        'Open My library',
        () => setTab('my'),
      ),
    );
    return;
  }
  if (catalogState === 'error') {
    content.append(
      empty(
        'Couldn’t load Public',
        'The catalog is temporarily unavailable. Your library is still here.',
        'Try again',
        () => void loadCatalog(),
      ),
    );
    footer.append(button('Open My library', 'secondary', () => setTab('my')));
    return;
  }
  if (catalogState !== 'ready') {
    content.append(element('p', '', 'Loading public catalog…'));
    return;
  }
  const pack = catalog.find((item) => item.id === packId);
  if (pack) {
    const detail = element('div', 'pack-detail');
    const heading = element('div', 'pack-heading');
    const back = button('‹', 'pack-back', () => {
      packId = null;
      search.value = '';
      renderPanel();
      content.scrollTop = 0;
    });
    back.setAttribute('aria-label', 'All packs');
    heading.append(back, element('h2', '', pack.name));
    detail.append(
      heading,
      element(
        'p',
        '',
        `${pack.author} · ${pack.license} · ${pack.items.length} objects`,
      ),
      element('p', 'pack-description', pack.description),
    );
    content.append(detail);
    const packActions = element('div', 'pack-actions');
    packActions.append(destinationPicker());
    const items = pack.items.map((item) => ({ ...item, pack: pack.name }));
    const collection = destination === 'team' ? teamItems : myItems;
    const allAdded = items.every((item) =>
      collection.some((saved) => saved.id === item.id),
    );
    const addPack = button(
      allAdded ? 'Pack added ✓' : `Add entire pack (${items.length})`,
      'primary pack-add',
      () => addItems(items, destination),
    );
    addPack.disabled = allAdded || (destination === 'team' && !canSaveTeam());
    packActions.append(addPack);
    content.append(packActions);
    if (!canSaveTeam()) content.append(element('p', '', teamReason()));
    const filtered = items.filter((item) => matches(item, query));
    if (filtered.length) content.append(objectGrid(filtered, 'public'));
    else content.append(element('p', '', 'No matching objects in this pack.'));
    footer.append(
      button(
        destination === 'team' ? 'Open Team library' : 'Open My library',
        'secondary',
        () => setTab(destination),
      ),
      element('span', '', 'Mirrored by DiagramRoom · Tap or drag to place'),
    );
    return;
  }
  content.append(
    element('p', '', 'Excalidraw public catalog · Mirrored by DiagramRoom'),
  );
  const packs = catalog.filter((pack) =>
    `${pack.name} ${pack.description} ${pack.author} ${pack.license} ${pack.items.map((item) => item.name).join(' ')}`
      .toLowerCase()
      .includes(query),
  );
  if (!packs.length)
    content.append(
      empty('No matching packs', 'Try searching by object, pack or author.'),
    );
  for (const pack of packs) {
    const row = button('', 'pack', () => {
      packId = pack.id;
      search.value = '';
      renderPanel();
      content.scrollTop = 0;
    });
    row.setAttribute('aria-label', `Open ${pack.name} pack`);
    const preview = element('span', 'pack-art');
    preview.setAttribute('aria-hidden', 'true');
    preview.append(...pack.items.slice(0, 4).map(art));
    const details = element('span', 'pack-info');
    details.append(
      element('strong', '', pack.name),
      element('small', '', `${pack.author} · ${pack.license}`),
      element('small', '', `${pack.items.length} objects`),
    );
    const matching =
      query &&
      pack.items
        .filter((item) => matches(item, query))
        .map((item) => item.name);
    if (matching?.length)
      details.append(element('small', '', `Matches: ${matching.join(', ')}`));
    row.append(preview, details, element('span', '', '›'));
    content.append(row);
  }
}
function renderPanel() {
  content.replaceChildren();
  footer.replaceChildren();
  const query = search.value.trim().toLowerCase();
  if (tab === 'my') renderMy(query);
  else if (tab === 'team') renderTeam(query);
  else if (tab === 'public') renderPublic(query);
  else
    content.append(
      empty(
        {
          icons: 'Icons',
          templates: 'Templates',
          find: 'Find on canvas',
          links: 'Links',
        }[tab],
        'This remains a separate sidebar tab in the editor.',
        'Return to Library',
        () => setTab('my'),
      ),
    );
}

function rectanglesOverlap(a, b) {
  const padding = 8;
  return (
    a.left < b.right + padding &&
    a.right > b.left - padding &&
    a.top < b.bottom + padding &&
    a.bottom > b.top - padding
  );
}
function availableBounds() {
  const bounds = canvas.getBoundingClientRect();
  const result = {
    left: bounds.left + 8,
    top: bounds.top + 8,
    right: bounds.right - 8,
    bottom: bounds.bottom - 8,
  };
  if (!panel.hidden) {
    const panelBounds = panel.getBoundingClientRect();
    if (matchMedia('(max-width: 760px)').matches)
      result.bottom = Math.min(result.bottom, panelBounds.top - 8);
    else result.right = Math.min(result.right, panelBounds.left - 8);
  }
  return result;
}
function fits(x, y) {
  const bounds = availableBounds();
  const target = { left: x - 48, right: x + 48, top: y - 40, bottom: y + 40 };
  if (
    target.left < bounds.left ||
    target.right > bounds.right ||
    target.top < bounds.top ||
    target.bottom > bounds.bottom
  )
    return false;
  return ![...canvas.querySelectorAll('[data-obstacle], .placed-object')].some(
    (node) => rectanglesOverlap(target, node.getBoundingClientRect()),
  );
}
function firstFreePosition() {
  const bounds = availableBounds();
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;
  const candidates = [];
  for (let y = bounds.top + 40; y <= bounds.bottom - 40; y += 24) {
    for (let x = bounds.left + 48; x <= bounds.right - 48; x += 24) {
      candidates.push({
        x,
        y,
        distance: (x - centerX) ** 2 + (y - centerY) ** 2,
      });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);
  return candidates.find(({ x, y }) => fits(x, y));
}
function placeByTap(item) {
  // Collapse the sheet first on a phone, where the canvas underneath provides
  // the best visible placement area. On larger screens it can stay open while choosing space.
  if (matchMedia('(max-width: 760px)').matches) closeLibrary();
  let position = firstFreePosition();
  if (!position && !panel.hidden) {
    closeLibrary();
    position = firstFreePosition();
  }
  if (position) commitPlacement(item, position.x, position.y);
  else showNotice('No free space here. Undo a placement and try again.');
}
function commitPlacement(item, x, y) {
  const bounds = canvas.getBoundingClientRect();
  placed.push({
    ...item,
    placementId: ++placementId,
    x: x - bounds.left,
    y: y - bounds.top,
  });
  redo = [];
  selected = false;
  document.querySelector('.orders').classList.remove('selected');
  closeLibrary();
  renderPlaced();
  showNotice(`${item.name} placed.`, true);
}
function renderPlaced() {
  const layer = $('placed-layer');
  layer.replaceChildren();
  placed.forEach((item, index) => {
    const node = element(
      'div',
      `placed-object${index === placed.length - 1 ? ' selected' : ''}`,
    );
    node.dataset.placementId = item.placementId;
    node.setAttribute('aria-label', `Placed ${item.name}`);
    node.style.left = `${item.x}px`;
    node.style.top = `${item.y}px`;
    node.append(art(item), element('span', '', item.name));
    layer.append(node);
  });
  $('undo').disabled = !placed.length;
  $('redo').disabled = !redo.length;
}
function undoPlacement() {
  if (!placed.length) return;
  const item = placed.pop();
  redo.push(item);
  renderPlaced();
  showNotice(`Undid ${item.name} placement.`);
}
function redoPlacement() {
  if (!redo.length) return;
  const item = redo.pop();
  placed.push(item);
  renderPlaced();
  showNotice(`${item.name} placed.`, true);
}
function startDrag(event, item) {
  if (event.button !== 0 || !event.isPrimary) return;
  drag = {
    item,
    pointer: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    active: false,
    panelWasOpen: !panel.hidden,
  };
}
function moveDrag(event) {
  if (!drag || event.pointerId !== drag.pointer) return;
  if (
    !drag.active &&
    Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 10
  )
    return;
  if (!drag.active) {
    drag.active = true;
    $('drag-ghost').replaceChildren(art(drag.item));
    $('drag-ghost').hidden = false;
  }
  // Collapse the phone sheet when intentionally dragging out of its preview.
  if (matchMedia('(max-width: 760px)').matches && !panel.hidden) closeLibrary();
  const ghost = $('drag-ghost');
  ghost.style.left = `${event.clientX}px`;
  ghost.style.top = `${event.clientY}px`;
  ghost.classList.toggle('blocked', !fits(event.clientX, event.clientY));
}
function finishDrag(event, cancelled = false) {
  if (!drag || event.pointerId !== drag.pointer) return;
  const current = drag;
  drag = null;
  if (!current.active) return;
  $('drag-ghost').hidden = true;
  suppressClick = true;
  setTimeout(() => {
    suppressClick = false;
  }, 0);
  if (!cancelled && fits(event.clientX, event.clientY))
    commitPlacement(current.item, event.clientX, event.clientY);
  else {
    if (current.panelWasOpen) panel.hidden = false;
    showNotice(
      cancelled ? 'Placement cancelled.' : 'Choose free space on the drawing.',
    );
  }
}
function selectScenario(nextScenario) {
  scenario = nextScenario;
  $('scenario').value = scenario;
  $('editor').dataset.scenario = scenario;
  if (scenario === 'empty') myItems = [];
  $('save-text').textContent = scenario === 'offline' ? 'Offline' : 'Saved';
  catalog = null;
  catalogState = 'idle';
  failurePending = scenario === 'error';
  catalogRequest++;
  destination = 'my';
  selected = false;
  document.querySelector('.orders').classList.remove('selected');
  closeMenus();
  hideNotice();
}
function reset() {
  myItems = [personalSeed];
  teamItems = [teamSeed];
  placed = [];
  redo = [];
  selectScenario('normal');
  closeLibrary();
  setTab('my');
  renderPlaced();
}
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').textContent = dark ? 'Light' : 'Dark';
}
$('theme').addEventListener('click', () =>
  setTheme(document.documentElement.dataset.theme !== 'dark'),
);
$('reset').addEventListener('click', reset);
$('scenario').addEventListener('change', () => {
  const nextScenario = $('scenario').value;
  selectScenario(nextScenario);
  openLibrary(
    nextScenario === 'viewer' || nextScenario === 'downgraded'
      ? 'team'
      : nextScenario === 'offline' || nextScenario === 'error'
        ? 'public'
        : 'my',
  );
});
$('stock').addEventListener('click', () =>
  panel.hidden ? openLibrary() : closeLibrary(),
);
$('close').addEventListener('click', closeLibrary);
$('insert').addEventListener('click', () => showMenu('insert-menu', 'insert'));
$('slash').addEventListener('click', () => {
  showMenu('slash-menu', 'slash');
  if (!$('slash-menu').hidden) $('slash-search').focus();
});
$('slash-search').addEventListener('input', () => {
  $('slash-library').hidden = !'from library'.includes(
    $('slash-search').value.toLowerCase(),
  );
});
for (const trigger of document.querySelectorAll('[data-open-library]'))
  trigger.addEventListener('click', () => openLibrary());
for (const trigger of panel.querySelectorAll('[data-tab]'))
  trigger.addEventListener('click', () => {
    hideNotice();
    setTab(trigger.dataset.tab);
  });
search.addEventListener('input', renderPanel);
$('undo').addEventListener('click', undoPlacement);
$('notice-undo').addEventListener('click', undoPlacement);
$('redo').addEventListener('click', redoPlacement);
document.querySelector('.orders').addEventListener('click', () => {
  selected = !selected;
  document.querySelector('.orders').classList.toggle('selected', selected);
  if (!panel.hidden) renderPanel();
});
document.addEventListener('pointermove', moveDrag);
document.addEventListener('pointerup', (event) => finishDrag(event));
document.addEventListener('pointercancel', (event) => finishDrag(event, true));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeMenus();
    closeLibrary();
    hideNotice();
  }
  if (event.target.matches('input, select, textarea')) return;
  if (event.key === '/') {
    event.preventDefault();
    $('slash').click();
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (event.shiftKey) redoPlacement();
    else undoPlacement();
  }
});
setTheme(prefersDark.matches);
reset();
