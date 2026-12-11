(() => {
  'use strict';
  const $ = (s,root=document) => root.querySelector(s);
  const $$ = (s,root=document) => [...root.querySelectorAll(s)];
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
  const projects = window.MORISSOT_PROJECTS;
  const details = window.MORISSOT_DETAILS || {};
  let catalogueView = "list";
  const featured = window.MORISSOT_FEATURED_IDS.map(id => projects.find(p=>p.id===id)).filter(Boolean);
  const normalize = value => String(value).toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
  const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  const dialogTriggers = new WeakMap();
  let activeProject = null;
  let projectReturn = null;
  let galleryIndex = 0;
  let draft = '';

  function openDialog(dialog) {
    if (dialog.open) {
      dialog.scrollTop = 0;
      $('.dialog-close', dialog).focus({preventScroll:true});
      return;
    }
    dialogTriggers.set(dialog, document.activeElement);
    dialog.showModal();
    document.body.classList.add('modal-open');
  }
  $$('dialog').forEach(dialog => {
    $('.dialog-close',dialog).addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click', event=> {
      if(event.target !== dialog) return;
      const box=dialog.getBoundingClientRect();
      if(event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener('close',()=>{
      document.body.classList.toggle('modal-open', Boolean($('dialog[open]')));
      const trigger = dialogTriggers.get(dialog);
      if (trigger?.isConnected && (document.activeElement === document.body || dialog.contains(document.activeElement))) trigger.focus({preventScroll:true});
    });
  });
  document.addEventListener('open-collection', () => openDialog($('#collection-dialog')));
  function selectionControl(p, compact = false) {
    const title = escape(p.displayTitle || p.title);
    return `<button type="button" class="save-project${compact ? ' compact' : ''}" data-collection-toggle="${p.id}" aria-pressed="false" aria-label="Добавить в справку: ${title}">${icon('bookmark')}<span>В справку</span></button>`;
  }
  function galleryLabel(project, index) {
    return project.mediaLabels?.[project.gallery[index]] || 'Фотография объекта';
  }
  function renderGalleryAlt(project, index) {
    return (project.displayTitle || project.title) + ' — ' + galleryLabel(project, index).toLocaleLowerCase('ru');
  }

  const toggle=$('.menu-toggle');
  const menu=$('#mobile-menu');
  const closeMenu=()=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Открыть меню');};
  toggle.addEventListener('click',()=>{
    const opening=menu.hidden;
    menu.hidden=!opening;
    toggle.setAttribute('aria-expanded',String(opening));
    toggle.setAttribute('aria-label',opening?'Закрыть меню':'Открыть меню');
  });
  $$('a',menu).forEach(link=>link.addEventListener('click',closeMenu));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){closeMenu();toggle.focus();}});
  document.addEventListener('click',e=>{if(!menu.hidden&&!$('.site-header').contains(e.target))closeMenu();});
  matchMedia('(min-width: 901px)').addEventListener('change',e=>{if(e.matches)closeMenu();});

  function renderFeatured(category = 'Все') {
    const chosen = category === 'Все' ? featured.filter(p => p.selected) : featured.filter(p => p.category === category);
    const leadId = {'Все': 8, 'Мосты': 13, 'Дороги и эстакады': 101, 'Спецсооружения': 8}[category];
    const list = [...chosen].sort((a, b) => Number(b.id === leadId) - Number(a.id === leadId));
    for (const button of $$('#projects .filter')) {
      const active = button.dataset.category === category;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    const grid = $('#project-grid');
    grid.dataset.category = category;
    grid.style.setProperty('--featured-rows', String(Math.max(1, Math.min(5, list.length - 1))));
    grid.innerHTML = list.map((p, index) => {
      const title = escape(p.displayTitle || p.title);
      const isLead = index === 0;
      const location = escape(p.place || p.region);
      const description = details[p.id]?.role || p.description;
      return `<article class="project-card ${isLead ? 'lead-project' : 'index-project'}">
        <a class="project-main" href="#project-${p.id}" data-open-project="${p.id}">
          <div class="project-image"><img src="assets/${escape(p.gallery[0])}" width="600" height="400" alt="" loading="lazy" decoding="async"></div>
          <div class="project-copy"><span class="card-category">${escape(p.category)} · ${location}</span><h3>${title}</h3>
          ${isLead ? `<p>${escape(description)}</p>` : ''}</div>
        </a>${selectionControl(p, true)}</article>`;
    }).join('');
    document.dispatchEvent(new Event('portfolio-render'));
  }
  $$('#projects .filter').forEach(button => button.addEventListener('click', () => renderFeatured(button.dataset.category)));
  $$('[data-select-category]').forEach(link => link.addEventListener('click', () => {
    setCatalogue(false);
    renderFeatured(link.dataset.selectCategory);
  }));

  function updateGallery() {
    const image=$('#gallery-image');
    image.src='assets/'+activeProject.gallery[galleryIndex];
    image.alt=renderGalleryAlt(activeProject, galleryIndex);
    const label = $('.archive-photo-label');
    if (label) label.textContent = galleryLabel(activeProject, galleryIndex);
    const counter=$('#gallery-counter');
    if(counter){counter.textContent=`${galleryIndex+1} / ${activeProject.gallery.length}`;$('#gallery-prev').disabled=galleryIndex===0;$('#gallery-next').disabled=galleryIndex===activeProject.gallery.length-1;}
  }
  function showProject(id, recordHistory = true, trigger = document.activeElement) {
    const p=projects.find(item=>item.id===id);
    if(!p)return;
    const d=details[id];
    const hash = '#project-' + id;
    if (recordHistory && !$('#project-dialog').open) {
      projectReturn = {trigger, hash: location.hash, scroll: window.scrollY};
    }
    if (recordHistory && location.hash !== hash) {
      const method = $('#project-dialog').open ? 'replaceState' : 'pushState';
      history[method]({morissotProject: true}, '', hash);
    }
    activeProject=p;galleryIndex=0;
    const gallery=p.gallery.length?`<div class="dialog-gallery"><img id="gallery-image" src="assets/${escape(p.gallery[0])}" alt="${escape(renderGalleryAlt(p, 0))}">${p.gallery.length>1?`<div class="gallery-controls"><button id="gallery-prev" class="previous" aria-label="Предыдущая фотография">Назад</button><span id="gallery-counter" aria-live="polite">1 / ${p.gallery.length}</span><button id="gallery-next" aria-label="Следующая фотография">Далее</button></div>`:''}<span class="archive-photo-label">${escape(galleryLabel(p, 0))}</span></div>`:'';
    const facts=d?.facts||[['Регион',p.region],['Направление',p.category]].filter(([, value]) => value);
    const related=projects.filter(other=>other.id!==p.id&&other.category===p.category).sort((a,b)=>(Number(!!b.gallery.length)-Number(!!a.gallery.length))).slice(0,2);
    $('#project-dialog-body').innerHTML=`<div class="project-dialog-text"><div class="passport-top"><span class="section-label">${escape(p.category)}</span><button id="share-project" class="share-project">Ссылка на проект</button></div><h2 id="project-dialog-title">${escape(p.displayTitle||p.title)}</h2><p class="dialog-location">${escape(p.place||p.region)}</p>${gallery}<dl class="project-facts">${facts.map(([name,value])=>`<div><dt>${escape(name)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>${d?`<div class="project-narrative"><section><h3>Задача</h3><p>${escape(d.challenge)}</p></section><section><h3>Роль института</h3><p>${escape(d.role)}</p></section><section><h3>Особенность</h3><p>${escape(d.feature)}</p></section></div>`:`<div class="project-narrative"><section><h3>Об объекте</h3><p>${escape(p.description)}</p></section></div>`}<div class="passport-actions">${selectionControl(p)}<button class="button button-orange" data-ask-project="${p.id}">Обсудить похожую задачу</button><a class="text-link" href="${escape(p.source)}" target="_blank" rel="noopener">${p.source.startsWith('assets/') ? 'Презентация, слайд '+p.slide : 'Архивное описание'}</a>${p.slide && !p.source.startsWith('assets/') ? `<a class="text-link" href="assets/morissot-presentation.pdf#page=${p.slide}" target="_blank" rel="noopener">Презентация, слайд ${p.slide}</a>` : ''}</div><p class="project-share-status" aria-live="polite"></p><div class="related-projects"><h3>Другие проекты направления</h3>${related.map(other=>`<button data-open-project="${other.id}"><span>${escape(other.displayTitle||other.title)}<small>${escape(other.region)}</small></span></button>`).join('')}</div></div>`;
    if(p.gallery.length>1){$('#gallery-prev').addEventListener('click',()=>{if(galleryIndex>0){galleryIndex--;updateGallery();}});$('#gallery-next').addEventListener('click',()=>{if(galleryIndex<p.gallery.length-1){galleryIndex++;updateGallery();}});updateGallery();}
    $('#share-project').addEventListener('click',async()=>{
      const base=window.location.href.split(/[?#]/)[0];
      const link=base+'#project-'+p.id;
      try{await navigator.clipboard.writeText(link);$('.project-share-status').textContent='Ссылка на проект скопирована.';}
      catch{$('.project-share-status').textContent=link;}
    });
    openDialog($('#project-dialog'));
    document.dispatchEvent(new Event('portfolio-render'));
  }
  $('#project-dialog').addEventListener('keydown',e=>{
    if(!activeProject || activeProject.gallery.length<2)return;
    if(e.key==='ArrowRight'&&galleryIndex<activeProject.gallery.length-1){galleryIndex++;updateGallery();e.preventDefault();}
    if(e.key==='ArrowLeft'&&galleryIndex>0){galleryIndex--;updateGallery();e.preventDefault();}
  });

  const regionSelect = $('#region-filter');
  const searchableText = value => normalize(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const searchIndex = new Map(projects.map(p => {
    const d = details[p.id];
    const fields = [p.title, p.displayTitle, p.region, p.place, p.category, p.description, d?.role, ...(d?.facts || []).flat()];
    return [p.id, searchableText(fields.filter(Boolean).join(' '))];
  }));
  function matchesTerm(text, term) {
    if (text.includes(term)) return true;
    if (!/^[а-я]{5,}$/.test(term)) return false;
    const stem = term.replace(/(?:иями|ами|ями|ого|его|ому|ему|ам|ям|ах|ях|ом|ем|ой|ей|ов|ев|[аеёиоуыэюя])$/u, '');
    return stem.length >= 4 && text.includes(stem);
  }
  [...new Set(projects.map(p=>p.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru')).forEach(region=>{const option=document.createElement('option');option.value=region;option.textContent=region;regionSelect.append(option);});
  function renderCatalogue() {
    const query=normalize($('#project-search').value);
    const tokens=searchableText(query).split(/\s+/).filter(Boolean);
    const region=regionSelect.value;
    const category=$('#archive-category').value;
    const photos=$('#photos-only').checked;
    const filtered=projects.filter(p=>(!region||p.region===region)&&(!category||p.category===category)&&(!photos||p.gallery.length)&&tokens.every(token=>matchesTerm(searchIndex.get(p.id),token)));
    $('#catalogue-count').textContent=`Найдено: ${filtered.length} из ${projects.length}`;
    const selected=[query?['query','Поиск: '+$('#project-search').value]:null,region?['region',region]:null,category?['category',category]:null,photos?['photos','С иллюстрациями']:null].filter(Boolean);
    $('#active-filters').innerHTML=selected.map(([key,label])=>`<button data-remove-filter="${key}" aria-label="Убрать фильтр: ${escape(label)}">${escape(label)} ${icon('close')}</button>`).join('');
    const container=$('#catalogue-list');container.classList.toggle('archive-grid',catalogueView==='grid');
    $$('[data-view]').forEach(button=>{const active=button.dataset.view===catalogueView;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    $('#reset-filters').hidden = !selected.length;
    if (!filtered.length) {
      container.innerHTML = '<p class="empty-archive">Ничего не нашлось. Проверьте название или сбросьте фильтры.</p>';
      return;
    }
    container.innerHTML = filtered.map(p => {
      const title = escape(p.displayTitle || p.title);
      const place = escape(p.place || p.region || '');
      const category = escape(p.category);
      const href = `href="#project-${p.id}" data-open-project="${p.id}"`;
      if (catalogueView === 'list') return `<article class="result-row">
        <a class="result-link" ${href}><span class="result-title">${title}</span><span class="result-place">${place}</span><span class="result-category">${category}</span></a>
        ${selectionControl(p, true)}</article>`;
      return `<article class="archive-tile ${p.gallery.length ? '' : 'text-tile'}"><a ${href}>
        ${p.gallery.length ? `<img src="assets/${escape(p.gallery[0])}" loading="lazy" alt="" width="448" height="336">` : ''}
        <div class="archive-tile-copy"><span class="card-category">${category}</span><h4>${title}</h4><p>${place}</p>
        ${p.gallery.length ? '' : `<p class="archive-excerpt">${escape(p.description)}</p>`}</div></a>${selectionControl(p, true)}</article>`;
    }).join('');
    document.dispatchEvent(new Event('portfolio-render'));
  }
  function setCatalogue(open) {
    $('#catalogue').hidden = !open;
    $('#featured-view').hidden = open;
    $('#open-catalogue').hidden = open;
    $('#close-catalogue').hidden = !open;
    $('#projects-heading').textContent = open ? 'Каталог проектов' : 'Избранные проекты';
    if (open) renderCatalogue();
  }
  function openCatalogue(region, move = true) {
    if (region !== undefined) {
      $('#project-search').value = '';
      regionSelect.value = region;
      $('#archive-category').value = '';
      $('#photos-only').checked = false;
    }
    setCatalogue(true);
    if (!move) return;
    if (location.hash !== '#catalogue') history.pushState(null, '', '#catalogue');
    $('#projects').scrollIntoView({behavior: 'instant', block: 'start'});
    $('#project-search').focus({preventScroll: true});
  }
  $$('[data-catalogue-jump]').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openCatalogue();
  }));
  $('#close-catalogue').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setCatalogue(false);
    if (location.hash !== '#projects') history.pushState(null, '', '#projects');
    $('#projects').scrollIntoView({behavior: 'instant', block: 'start'});
    $('#open-catalogue').focus({preventScroll: true});
  });
  $('#project-search').addEventListener('input',renderCatalogue);
  regionSelect.addEventListener('change',renderCatalogue);
  $('#archive-category').addEventListener('change',renderCatalogue);
  $('#reset-filters').addEventListener('click',()=>{$('#project-search').value='';regionSelect.value='';$('#archive-category').value='';$('#photos-only').checked=false;renderCatalogue();$('#project-search').focus();});
  $('#all-regions').addEventListener('click',e=>{const button=e.target.closest('[data-region]');if(button)openCatalogue(button.dataset.region);});
  $('#photos-only').addEventListener('change',renderCatalogue);
  $$('[data-view]').forEach(button=>button.addEventListener('click',()=>{catalogueView=button.dataset.view;renderCatalogue();}));
  $('#active-filters').addEventListener('click',e=>{const key=e.target.closest('[data-remove-filter]')?.dataset.removeFilter;if(!key)return;if(key==='query')$('#project-search').value='';if(key==='region')regionSelect.value='';if(key==='category')$('#archive-category').value='';if(key==='photos')$('#photos-only').checked=false;renderCatalogue();const next=$('#active-filters button')||$('#project-search');next.focus({preventScroll:true});});

  const offices={
    moscow:{role:'ГОЛОВНОЙ ОФИС',phone:'+7 (495) 662-33-36',tel:'+74956623336',address:'111250, Москва, проезд Завода Серп и Молот, д. 6, корп. 1'},
    kazan:{role:'КОНТАКТЫ ПОДРАЗДЕЛЕНИЯ ИЗ АРХИВА',phone:'+7 (843) 273-97-36',tel:'+78432739736',address:'420029, Казань, ул. Пионерская, д. 17'},
    saratov:{role:'КОНТАКТЫ ПОДРАЗДЕЛЕНИЯ ИЗ АРХИВА',phone:'+7 (8452) 44-15-19',tel:'+78452441519',address:'410080, Саратов, проспект Строителей, д. 1А'}
  };
  function selectOffice(key) {
    const office=offices[key];
    $$('.office-tab').forEach(tab=>{const active=tab.dataset.office===key;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;tab.classList.toggle('active',active);});
    $('#office-panel').setAttribute('aria-labelledby','office-'+key);
    $('#office-role').textContent=office.role;
    $('#office-phone').textContent=office.phone;$('#office-phone').href='tel:'+office.tel;
    $('#office-address').textContent=office.address;
    $('#office-map').href='https://yandex.ru/maps/?text='+encodeURIComponent(office.address);
  }
  const tabs=$$('.office-tab');
  tabs.forEach(tab=>{tab.addEventListener('click',()=>selectOffice(tab.dataset.office));tab.addEventListener('keydown',e=>{let index=tabs.indexOf(tab);if(e.key==='ArrowRight')index=(index+1)%tabs.length;else if(e.key==='ArrowLeft')index=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')index=0;else if(e.key==='End')index=tabs.length-1;else return;e.preventDefault();selectOffice(tabs[index].dataset.office);tabs[index].focus();});});

  const infoContent={
    institute:`<div class="kicker">Об институте</div><h2 id="info-dialog-title">История «Мориссота»</h2><p>Институт основали в 2004 году двое выпускников Московского государственного университета путей сообщения. Первой специализацией стали металлические пролётные строения малых и средних мостов.</p><h3>Север, море и город</h3><p>Институт разрабатывал типовые пролётные строения для Крайнего Севера и сейсмически активных районов, конструкции морских эстакад и столичных развязок. Проектные работы выполнялись во всех федеральных округах России и в Казахстане.</p><h3>Инженерный опыт</h3><p>За первые 20 лет работы выполнено более 500 проектов. Среди них — несущие конструкции санно-бобслейной трассы в Парамоново, железнодорожный мост через Лену в Усть-Куте и сооружения на маршруте Адлер — Красная Поляна.</p><h3>Разработки и документы</h3><p>В презентации приведены патент на комплект оборудования для забивки свай, свидетельство СРО и сертификат ИСО 9001:2008.</p><p><a class="text-link" href="assets/morissot-presentation.pdf#page=8" target="_blank" rel="noopener">Посмотреть документы на слайде 8</a></p><a class="text-link" href="assets/morissot-presentation.pdf#page=2" target="_blank" rel="noopener">Презентация института</a>`,
    sources:`<div class="kicker">Материалы сайта</div><h2 id="info-dialog-title">Источники</h2><p>История института, сведения о первых 20 годах работы, заказчиках и новых карточках объектов взяты из корпоративной презентации. Фотографии главного экрана и материалы Парамоново опубликованы в том же документе.</p><p>Архивные описания, технические параметры отдельных конструкций и контакты подразделений перенесены из предыдущего сайта «Мориссота». В карточках приведены ссылки на соответствующие материалы.</p><a class="text-link" href="assets/morissot-presentation.pdf" target="_blank" rel="noopener">Открыть презентацию</a><p><a class="text-link" href="http://morissot.ru/" target="_blank" rel="noopener">Архивный сайт института</a></p>`

  };
  $$('[data-info]').forEach(button=>button.addEventListener('click',()=>{$('#info-dialog-body').innerHTML='<div class="info-content">'+infoContent[button.dataset.info]+'</div>';openDialog($('#info-dialog'));}));

  $('#request').addEventListener('submit',e=>{
    e.preventDefault();
    const form=e.currentTarget;
    if(!form.reportValidity())return;
    const data=new FormData(form);
    const value=key=>String(data.get(key)||'').trim();
    if(!value('name') || value('message').length<10){showToast('Укажите имя и опишите задачу — не менее 10 символов.');return;}
    const subject='Обсуждение проекта — '+value('direction');
    draft=`Здравствуйте!\n\nХочу обсудить проект.\n\nНаправление: ${value('direction')}\nИмя: ${value('name')}\nЭлектронная почта: ${value('email')}\nОрганизация: ${value('company')||'Не указана'}\nРасположение объекта: ${value('location')||'Пока не указано'}\nХарактер задачи: ${value('stage')||'Пока уточняю'}\n\nЗадача:\n${value('message')}\n\nС уважением,\n${value('name')}`;
    $('#draft-text').textContent=draft;
    $('#send-email').setAttribute('href','mailto:sekretar@morissot.ru?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(draft));
    $('#copy-status').textContent='';
    openDialog($('#draft-dialog'));
  });
  $('#copy-draft').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(draft);$('#copy-status').textContent='Текст письма скопирован.';}
    catch{const selection=window.getSelection();const range=document.createRange();range.selectNodeContents($('#draft-text'));selection.removeAllRanges();selection.addRange(range);$('#copy-status').textContent='Текст выделен. Нажмите Ctrl+C или используйте команду «Копировать».';}
  });
  $('#download-draft').addEventListener('click',()=>{
    const blob=new Blob(['\ufeff'+draft],{type:'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='morissot-project-request.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  let toastTimer;
  function showToast(text){const toast=$('#toast');toast.textContent=text;toast.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),4500);}

  const tasks={
    bridges:{title:'Мостовые сооружения',intro:'Новый переход, реконструкция или отдельные несущие конструкции.',scope:['Пролётные строения и опоры','Рабочая документация','Автодорожные и железнодорожные объекты'],ids:[13,7],direction:'Мостовые сооружения'},
    transport:{title:'Дороги и транспортные развязки',intro:'Эстакады, путепроводы и пересечения в составе транспортной инфраструктуры.',scope:['Конструкции эстакад','Автомобильные дороги','Отдельные несущие элементы'],ids:[10,16],direction:'Дороги и транспортные развязки'},
    special:{title:'Специальные сооружения',intro:'Морские эстакады и конструкции для сложных строительных задач.',scope:['Портовые эстакады','СВСиУ и кондукторы','Специальные несущие конструкции'],ids:[11,31],direction:'Специальные сооружения'},
    support:{title:'Сопровождение и документация',intro:'Уточните, какой раздел или этап требуется проработать для вашего объекта.',scope:['Проекты организации строительства','Сметная документация','Экологические обоснования и авторский надзор'],ids:[55,31],direction:'Сопровождение проекта'}
  };
  function renderTask(key) {
    const task=tasks[key];
    $$('[data-task]').forEach(button=>{const active=button.dataset.task===key;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});
    $('#task-panel').setAttribute('aria-labelledby','task-'+key);
    $('#task-panel').innerHTML=`<div class="task-summary"><span class="section-label">Направление</span><h3>${task.title}</h3><p>${task.intro}</p><ul>${task.scope.map(x=>`<li>${x}</li>`).join('')}</ul><button class="button button-dark" data-task-request="${key}">Обсудить эту задачу</button></div><div class="task-examples"><span class="section-label">Проекты</span>${task.ids.map(id=>{const p=projects.find(x=>x.id===id);return `<button class="task-example" data-open-project="${id}"><img src="assets/${escape(p.gallery[0])}" width="100" height="74" alt="" loading="lazy"><span>${escape(p.displayTitle||p.title)}<small>${escape(p.region)}</small></span></button>`;}).join('')}</div>`;
  }
  function setupTabs(selector,activate) {
    const tabs=$$(selector);tabs.forEach(tab=>{tab.addEventListener('click',()=>activate(tab));tab.addEventListener('keydown',e=>{let i=tabs.indexOf(tab);if(e.key==='ArrowRight')i=(i+1)%tabs.length;else if(e.key==='ArrowLeft')i=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();activate(tabs[i]);tabs[i].focus();});});
  }
  setupTabs('[data-task]',tab=>renderTask(tab.dataset.task));
  function storyDrawing(id) {
    const arch=id===7;
    return `<svg viewBox="0 0 520 140" role="img" aria-label="${arch?'Принцип арочной системы с ездой понизу':'Пролётная схема: 85, 120 и 85 метров'}"><g fill="none" stroke="currentColor"><path d="M26 72H494M78 72V93M442 72V93" stroke-width="2"/>${arch?'<path d="M78 71Q260-42 442 71M116 51V71M164 31V71M212 19V71M260 15V71M308 19V71M356 31V71M404 51V71" stroke-width="1.5"/><path d="M78 102H442M78 98V106M442 98V106" stroke-width=".7"/>':'<path d="M184.69 72V93M335.31 72V93M78 102H442M78 98V106M184.69 98V106M335.31 98V106M442 98V106" stroke-width=".8"/>'}</g><g fill="currentColor" font-family="Manrope,Arial,sans-serif" font-size="20" text-anchor="middle">${arch?'<text x="260" y="129">56 м — полная длина пролётного строения</text>':'<text x="131.35" y="129">85 м</text><text x="260" y="129">120 м</text><text x="388.66" y="129">85 м</text>'}</g></svg>`;
  }
  function renderStory(id) {
    const p=projects.find(x=>x.id===id),d=details[id];
    $$('[data-story]').forEach(button=>{const active=Number(button.dataset.story)===id;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});
    $('#story-panel').setAttribute('aria-labelledby','story-'+id);
    $('#story-panel').innerHTML=`<div class="story-body"><div class="story-visual"><img src="assets/${p.gallery[0]}" width="448" height="336" loading="lazy" alt="${escape(p.displayTitle)} — архивная фотография"><div class="story-drawing">${storyDrawing(id)}<span>Условная иллюстрация конструктивного принципа</span></div></div><div class="story-copy"><span class="section-label">${escape(p.place||p.region)}</span><h3>${escape(d.storyTitle)}</h3><p>${escape(d.storyText)}</p><div class="story-metrics">${d.metrics.map(([value,label])=>`<div><strong>${escape(value)}</strong><span>${escape(label)}</span></div>`).join('')}</div><button class="button button-orange" data-open-project="${id}">Паспорт проекта</button><button class="story-discuss" data-ask-project="${id}">Обсудить похожую задачу</button></div></div>`;
  }
  setupTabs('[data-story]',tab=>renderStory(Number(tab.dataset.story)));
  function renderRegions(country='all') {
    const counts=new Map();projects.forEach(p=>{if(p.region) counts.set(p.region,(counts.get(p.region)||0)+1);});
    $('#region-total').textContent=String(counts.size);
    const regions=[...counts].filter(([name])=>country==='all'||(country==='kazakhstan'?name==='Кызылординская область':name!=='Кызылординская область')).sort((a,b)=>a[0].localeCompare(b[0],'ru'));
    $('#all-regions').innerHTML=regions.map(([name,count])=>`<button data-region="${escape(name)}"><span>${escape(name)}</span><strong>${count}</strong></button>`).join('');
    $$('[data-country]').forEach(button=>{const active=button.dataset.country===country;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  }
  $$('[data-country]').forEach(button=>button.addEventListener('click',()=>renderRegions(button.dataset.country)));
  function startRequest(direction,reference='') {
    const open=$('dialog[open]');if(open){projectReturn=null;history.replaceState(null,'','#request');open.close();}
    const form=$('#request');$('[name="direction"]',form).value=direction;
    if(reference){const field=$('[name="message"]',form);const line='Ориентир из портфолио: '+reference+'.';if(!field.value.trim())field.value=line+'\n\nМоя задача: ';else if(!field.value.includes(reference))field.value+='\n\n'+line;}
    form.scrollIntoView({behavior:motion(),block:'start'});$('[name="name"]',form).focus({preventScroll:true});
    showToast('Направление выбрано. Расскажите о своём объекте.');
  }
  document.addEventListener('click',e=>{
    const project=e.target.closest('[data-open-project]');
    if (project) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      showProject(Number(project.dataset.openProject), true, project);
      return;
    }
    const story = e.target.closest('[data-featured-story]');
    if (story) renderStory(Number(story.dataset.featuredStory));
    const request=e.target.closest('[data-ask-project]');if(request){const p=projects.find(x=>x.id===Number(request.dataset.askProject));startRequest(details[p.id]?.direction||(p.category==='Мосты'?'Мостовые сооружения':p.category==='Дороги и эстакады'?'Дороги и транспортные развязки':'Специальные сооружения'),p.displayTitle||p.title);return;}
    const task=e.target.closest('[data-task-request]');if(task){startRequest(tasks[task.dataset.taskRequest].direction);return;}
    const service=e.target.closest('[data-service-request]');if(service)startRequest(service.dataset.serviceRequest);
  });
  const serviceExamples=[[13,7],[10,104],[11,8],[],[31],[]];
  $$('.service-content').forEach((section,i)=>{
    if (!serviceExamples[i]?.length) return;
    const examples=document.createElement('div');examples.className='service-examples';examples.innerHTML='<span>Примеры работ</span>'+serviceExamples[i].map(id=>{const p=projects.find(x=>x.id===id);return `<button data-open-project="${id}">${escape(p.displayTitle||p.title)}</button>`;}).join('');section.append(examples);
  });
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){$$('.desktop-nav a').forEach(link=>{const active=link.getAttribute('href')==='#'+entry.target.id;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});}},{rootMargin:'-20% 0px -55% 0px'});$$('main > section[id]').forEach(section=>observer.observe(section));}
  function applyRoute() {
    const hash = location.hash;
    const match = hash.match(/^#project-(\d+)$/);
    const dialog = $('#project-dialog');
    if (match) {
      showProject(Number(match[1]), false);
      return;
    }
    if (dialog.open) dialog.close();
    if (hash === '#catalogue' && $('#catalogue').hidden) {
      openCatalogue(undefined, false);
      $('#projects').scrollIntoView({block: 'start', behavior: 'instant'});
    }
    if (hash === '#projects' && !$('#catalogue').hidden) setCatalogue(false);
    if (hash === '#task-finder') $('#task-disclosure').open = true;
    if (projectReturn && hash === projectReturn.hash) {
      const previous = projectReturn;
      projectReturn = null;
      requestAnimationFrame(() => {
        if (!previous.trigger?.isConnected || !previous.trigger.getClientRects().length) return;
        window.scrollTo({top: previous.scroll, behavior: 'instant'});
        previous.trigger.focus({preventScroll: true});
      });
    }
  }
  window.addEventListener('hashchange', applyRoute);
  $('#project-dialog').addEventListener('close', () => {
    if (!/^#project-\d+$/.test(location.hash)) return;
    if (history.state?.morissotProject) history.back();
    else {
      history.replaceState(null, '', '#projects');
      $('#projects').scrollIntoView({behavior: 'instant', block: 'start'});
      $('#projects-heading').focus({preventScroll: true});
    }
  });
  document.querySelectorAll('a[href="#task-finder"]').forEach(link => link.addEventListener('click', () => {
    $('#task-disclosure').open = true;
  }));
  renderTask('bridges');
  renderStory(13);
  renderRegions();
  renderFeatured();
  applyRoute();
})();
