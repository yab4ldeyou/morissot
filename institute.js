(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const projects = window.MORISSOT_PROJECTS;
  const catalogue = new Map(projects.map((project, index) => [project.id, {project, index}]));
  const assets = 'assets/portfolio/';

  const slides = [
    {id: 102, image: 'yuribey', small: 'yuribey-cover', place: 'Ямал',
     alt: 'Железнодорожный мост через Юрибей пересекает тундру на полуострове Ямал'},
    {id: 101, image: 'zsd-panorama', small: 'zsd-panorama-mobile', place: 'Санкт-Петербург',
     alt: 'Опоры Западного скоростного диаметра у Финского залива'},
    {id: 103, image: 'samara', place: 'Самара',
     alt: 'Вечерний вид на освещённый Фрунзенский мост через реку Самару'}
  ];
  const slideButtons = [...document.querySelectorAll('[data-slide]')];
  function selectSlide(index) {
    const slide = slides[index];
    const project = catalogue.get(slide.id).project;
    byId('hero-small').srcset = assets + (slide.small || slide.image) + '.webp';
    byId('hero-photo').src = assets + slide.image + '.webp';
    byId('hero-photo').alt = slide.alt;
    byId('hero-place').textContent = slide.place;
    const link = byId('hero-project');
    link.dataset.openProject = slide.id;
    link.href = '#project-' + slide.id;
    byId('hero-project-name').textContent = project.displayTitle;
    slideButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }
  slideButtons.forEach((button, i) => button.addEventListener('click', () => selectSlide(i)));

  const stages = [
    [{file: 'paramonovo-cad', caption: 'Чертёж трассы в AutoCAD'}],
    [{file: 'paramonovo-model', caption: 'Трёхмерная модель несущих конструкций эстакады'}],
    [
      {file: 'paramonovo-piles', caption: 'Начало работ. Устройство основания'},
      {file: 'paramonovo-piers', caption: 'Возведение опор эстакады'},
      {file: 'paramonovo-frame', caption: 'Монтаж каркаса стартовой части'},
      {file: 'paramonovo-track', caption: 'Конструкции трассы в период строительства'},
      {file: 'paramonovo-finish', caption: 'Стартовая часть и эстакада на завершающем этапе'}
    ],
    [{file: 'paramonovo-span', caption: 'Эстакада санно-бобслейной трассы после окончания работ'}]
  ];
  const stageButtons = [...document.querySelectorAll('[data-stage]')];
  let stage = 0;
  let step = 0;
  function showStage(nextStage, nextStep = 0) {
    stage = nextStage;
    step = nextStep;
    const sequence = stages[stage];
    const entry = sequence[step];
    stageButtons.forEach((button, index) => {
      button.setAttribute('aria-selected', String(stage === index));
      button.tabIndex = stage === index ? 0 : -1;
    });
    const panel = byId('stage-panel');
    panel.classList.toggle('is-drawing', stage < 2);
    panel.setAttribute('aria-labelledby', stageButtons[stage].id);
    byId('stage-image').src = assets + entry.file + '.webp';
    byId('stage-image').alt = entry.caption;
    byId('stage-caption').textContent = entry.caption;
    panel.querySelector('.construction-controls').hidden = sequence.length < 2;
    byId('stage-progress').textContent = (step + 1) + ' / ' + sequence.length;
    byId('stage-prev').disabled = step === 0;
    byId('stage-next').disabled = step === sequence.length - 1;
  }
  stageButtons.forEach((button, index) => {
    button.addEventListener('click', () => showStage(index));
    button.addEventListener('keydown', event => {
      const keys = {ArrowRight: (index + 1) % stages.length, ArrowLeft: (index + stages.length - 1) % stages.length,
                    Home: 0, End: stages.length - 1};
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      showStage(keys[event.key]);
      stageButtons[stage].focus();
    });
  });
  byId('stage-prev').addEventListener('click', () => { if (step > 0) showStage(stage, step - 1); });
  byId('stage-next').addEventListener('click', () => { if (step + 1 < stages[stage].length) showStage(stage, step + 1); });

  const storageKey = 'morissot-institut.portfolio-selection.v1';
  const collectionDialog = byId('collection-dialog');
  const downloadButton = byId('download-collection');
  let exporting = false;
  function readSelection() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return new Set(Array.isArray(saved) ? saved.filter(id => catalogue.has(id)) : []);
    } catch { return new Set(); }
  }
  let selection = readSelection();
  function updateControls() {
    document.querySelectorAll('.set-count').forEach(el => {el.textContent = selection.size;});
    for (const button of document.querySelectorAll('[data-collection-toggle]')) {
      const id = Number(button.dataset.collectionToggle);
      const project = catalogue.get(id)?.project;
      if (!project) continue;
      const selected = selection.has(id);
      const action = selected ? 'Убрать из справки' : 'Добавить в справку';
      const accessibleName = action + ': ' + (project.displayTitle || project.title);
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', accessibleName);
      button.title = action;
      button.querySelector('span').textContent = selected ? 'В справке' : 'В справку';
      button.querySelector('use').setAttribute('href', selected ? '#check' : '#bookmark');
    }
    downloadButton.disabled = exporting || !selection.size;
  }
  function showList() {
    const list = byId('collection-items');
    list.replaceChildren();
    if (!selection.size) {
      const empty = document.createElement('li');
      empty.className = 'collection-empty';
      empty.textContent = 'Справка пока пуста. Нажмите закладку рядом с проектом или кнопку «В справку» в его карточке.';
      list.append(empty);
      return;
    }
    for (const id of selection) {
      const project = catalogue.get(id).project;
      const item = document.createElement('li');
      const copy = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = project.displayTitle || project.title;
      const location = document.createElement('span');
      location.textContent = [project.place || project.region, project.category].filter(Boolean).join(' · ');
      copy.append(title, location);
      const remove = document.createElement('button');
      remove.className = 'remove-saved';
      remove.type = 'button';
      remove.dataset.removeSaved = id;
      remove.textContent = 'Убрать';
      remove.setAttribute('aria-label', 'Убрать из справки: ' + title.textContent);
      item.append(copy, remove);
      list.append(item);
    }
  }
  function toggle(id) {
    if (!catalogue.has(id)) return;
    if (selection.has(id)) selection.delete(id);
    else selection.add(id);
    try { localStorage.setItem(storageKey, JSON.stringify([...selection])); } catch {}
    byId('collection-status').textContent = '';
    updateControls();
    if (collectionDialog.open) showList();
  }
  document.addEventListener('portfolio-render', updateControls);
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    selection = readSelection();
    updateControls();
    if (collectionDialog.open) showList();
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-open-collection')) {
      byId('collection-status').textContent = '';
      showList();
      updateControls();
      document.dispatchEvent(new Event('open-collection'));
    } else if (button.hasAttribute('data-collection-toggle')) {
      toggle(Number(button.dataset.collectionToggle));
    } else if (button.hasAttribute('data-remove-saved')) {
      toggle(Number(button.dataset.removeSaved));
      const next = byId('collection-items').querySelector('button') || byId('continue-selection');
      next.focus();
    }
  });
  byId('continue-selection').addEventListener('click', () => {
    collectionDialog.close();
    byId('open-catalogue').click();
  });

  downloadButton.addEventListener('click', async () => {
    if (exporting || !selection.size) return;
    const requested = [...selection].map(id => catalogue.get(id).index);
    const status = byId('collection-status');
    exporting = true;
    updateControls();
    status.textContent = 'Готовим PDF…';
    try {
      const [pdfModule, response] = await Promise.all([
        import('./assets/vendor/pdf-tools.mjs'), fetch('assets/project-sheets.pdf')
      ]);
      if (!response.ok) throw new Error('PDF source unavailable');
      const PDFDocument = pdfModule.default;
      const original = await PDFDocument.load(await response.arrayBuffer());
      const pdf = await PDFDocument.create();
      pdf.setTitle('Мориссот — справка об опыте');
      pdf.setAuthor('Институт «Мориссот»');
      const pages = await pdf.copyPages(original, requested);
      pages.forEach(page => pdf.addPage(page));
      const blob = new Blob([await pdf.save()], {type: 'application/pdf'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Мориссот_Справка_об_опыте.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = 'PDF готов. Страниц в справке: ' + pages.length + '.';
    } catch {
      status.textContent = 'Не удалось подготовить PDF. Проверьте соединение и попробуйте ещё раз.';
    } finally {
      exporting = false;
      updateControls();
    }
  });
  updateControls();
})();
