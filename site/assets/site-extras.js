(() => {
  'use strict';

  const activities = [
    { title: 'Åpning og idéoppstart', meta: 'Møteplass · Mandag', terms: 'åpning start møteplass presentasjon idéutfordring', href: '/program/kickoff', image: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=80' },
    { title: 'Mini Game Jam', meta: 'Spilldesign · Tirsdag', terms: 'spilldesign game jam spill prototype papir spillmal vinter jul juletema', href: '/program/game-jam', image: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=900&q=80' },
    { title: 'KI for spillidéer', meta: 'KI og spill · Onsdag', terms: 'ki kunstig intelligens spilldesign historier figurer verdener vinter jul julelys', href: '/program/ki-vr', image: 'https://images.unsplash.com/photo-1535223289827-42f1e9919769?auto=format&fit=crop&w=900&q=80' },
    { title: 'Vennlig e-sportutfordring', meta: 'E-sport · Torsdag', terms: 'spill gaming esport e-sport fair play turnering', href: '/program/web-esport', image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=900&q=80' },
    { title: 'Spillkunst, lyd og visning', meta: 'Del og lær · Fredag', terms: 'spillkunst tegning lyd visning avslutning demo juleverksted vinter jul', href: '/program/showcase', image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80' },
  ];

  const pages = [
    { title: 'Program og aktiviteter', meta: 'Program for uka', terms: 'program kalender aktiviteter', href: '/program' },
    { title: 'Billetter', meta: 'Ikke i salg ennå', terms: 'billett bestilling demo test pris', href: '/billetter' },
    { title: 'Kart og veibeskrivelse', meta: 'Hamar Kulturhus · 2. etasje, Torggata 100', terms: 'kart adresse hvor sted veibeskrivelse', href: '/kart' },
    { title: 'Spørsmål og svar', meta: 'Praktisk informasjon', terms: 'spørsmål svar faq informasjon', href: '/sporsmal' },
    { title: 'Om HamarTech', meta: 'Teknologi møter kreativitet', terms: 'om prosjekt ide teknologi', href: '/om' },
  ];

  const normalise = value => (value || '').toLocaleLowerCase('no').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const route = path => {
    window.history.pushState({}, '', window.location.protocol === 'file:' ? `#${path}` : path);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fixFileAssets = root => {
    if (window.location.protocol !== 'file:') return;
    root.querySelectorAll('img[src^="/assets/"]').forEach(image => {
      image.src = `./assets/${image.getAttribute('src').slice('/assets/'.length)}`;
    });
  };

  let searchLayer;
  let searchInput;
  let searchResults;
  let chatLayer;
  let chatLog;
  let chatInput;

  function closeSearch() {
    if (!searchLayer) return;
    searchLayer.hidden = true;
    document.body.classList.remove('ht-search-open');
  }

  function renderSearch(query = '', revealResults = false) {
    if (!searchResults) return;
    searchResults.replaceChildren();
    const q = normalise(query.trim());
    if (!q) return;
    if (!revealResults) return;
    const matches = [...activities, ...pages].filter(item => normalise(`${item.title} ${item.meta} ${item.terms}`).includes(q));
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'ht-search-hint';
      empty.textContent = 'Ingen treff. Prøv «spill», «KI», «kart» eller «program».';
      searchResults.append(empty);
      return;
    }
    const appendSection = (heading, entries) => {
      if (!entries.length) return;
      const title = document.createElement('h2');
      title.className = 'ht-search-results-heading';
      title.textContent = heading;
      searchResults.append(title);
      entries.forEach(item => {
        const link = document.createElement('a');
        link.className = 'ht-search-result';
        link.href = item.href;
        if (item.image) {
          const img = document.createElement('img');
          img.src = item.image;
          img.alt = '';
          img.loading = 'lazy';
          link.append(img);
        }
        const text = document.createElement('span');
        const meta = document.createElement('small');
        const title = document.createElement('b');
        meta.textContent = item.meta;
        title.textContent = item.title;
        text.append(meta, title);
        const arrow = document.createElement('i');
        arrow.textContent = 'LES MER';
        link.append(text, arrow);
        searchResults.append(link);
      });
    };
    appendSection('ARRANGEMENTER', matches.filter(item => item.href.startsWith('/program/')));
    appendSection('SIDER OG INFORMASJON', matches.filter(item => !item.href.startsWith('/program/')));
  }

  function submitSearch() {
    if (!searchInput || !searchInput.value.trim()) return;
    renderSearch(searchInput.value, true);
  }

  function openSearch() {
    if (!searchLayer) return;
    closeMenu();
    searchLayer.hidden = false;
    document.body.classList.add('ht-search-open');
    renderSearch(searchInput.value);
    window.requestAnimationFrame(() => searchInput.focus());
  }

  function closeMenu() {
    const close = document.querySelector('.mega-menu .mega-close');
    if (close) close.click();
  }

  function buildSearch() {
    searchLayer = document.createElement('section');
    searchLayer.id = 'ht-search-layer';
    searchLayer.className = 'ht-search-layer';
    searchLayer.hidden = true;
    searchLayer.setAttribute('role', 'dialog');
    searchLayer.setAttribute('aria-modal', 'true');
    searchLayer.setAttribute('aria-labelledby', 'ht-search-title');
    searchLayer.innerHTML = '<header class="ht-search-header"><a class="ht-search-brand" href="/" aria-label="HamarTech – forsiden"><img src="/assets/HamarTech-logo-farge-horisontal-transparent.png" alt="HamarTech"></a><nav aria-label="Søkenavigasjon"><span class="ht-search-current"><img src="/assets/search.svg" alt="">Søk</span><a href="/program" data-ht-route>Program</a><a href="/kart" data-ht-route>Kart</a><a href="/om" data-ht-route>Om HamarTech</a><a href="/sporsmal" data-ht-route>Spørsmål</a><button type="button" class="ht-search-account">Min side</button><button type="button" class="ht-search-menu"><span class="ht-search-menu-icon">☰</span><span>Meny</span></button><button type="button" class="ht-search-close" aria-label="Lukk søk"><span aria-hidden="true">×</span><span>Lukk</span></button></nav></header><div class="ht-search-content"><h1 id="ht-search-title">SØK</h1><label class="ht-search-field"><span class="sr-only">Søk på HamarTech</span><input autocomplete="off" type="search" placeholder="Søk etter aktivitet, tema eller informasjon"><button type="button" class="ht-search-submit" aria-label="Søk"><img class="ht-search-submit-icon" src="/assets/search.svg" alt=""></button></label><div class="ht-search-results" aria-live="polite"></div></div>';
    fixFileAssets(searchLayer);
    searchLayer.insertAdjacentHTML('beforeend', '<footer class="ht-search-footer"><div class="ht-search-footer-frame"><div class="ht-search-footer-card"><div class="ht-search-footer-brand"><a class="ht-search-footer-logo" href="/" data-ht-route aria-label="HamarTech – forsiden"><img src="/assets/HamarTech-logo-farge-horisontal-transparent.png" alt="HamarTech"></a><p>Et skoleprosjekt for ungdom som vil utforske spill og teknologi.</p></div><nav aria-label="Utforsk HamarTech"><b>Utforsk</b><a href="/program" data-ht-route>Program</a><a href="/billetter" data-ht-route>Billetter</a><a href="/kart" data-ht-route>Kart og veibeskrivelse</a><a href="/om" data-ht-route>Om HamarTech</a><a href="/sporsmal" data-ht-route>Spørsmål og svar</a></nav><div class="ht-search-footer-address"><b>Hamar Kulturhus</b><small>Hamar Kulturhus · 2. etasje</small><span>Torggata 100</span><span>2317 Hamar</span><a href="https://www.hamar-kulturhus.no/saler/" target="_blank" rel="noreferrer">Besøk Hamar Kulturhus ↗</a></div></div><div class="ht-search-footer-note"><div><span>HAMARTECH · HAMARREGIONEN</span><b>Lag noe sammen.</b></div><p>HamarTech arrangeres 15.–19. februar 2027 på Hamar Kulturhus.</p><a href="/" data-ht-route>Til forsiden ↑</a></div></div></footer>');
    fixFileAssets(searchLayer);
    document.body.append(searchLayer);
    searchInput = searchLayer.querySelector('input');
    searchResults = searchLayer.querySelector('.ht-search-results');
    searchInput.addEventListener('input', () => renderSearch(searchInput.value));
    searchInput.addEventListener('keyup', event => {
      if ((event.code === 'Space' || event.key === ' ') && searchInput.value.trim()) submitSearch();
    });
    searchInput.addEventListener('keydown', event => {
      if (event.key === 'Enter' && searchInput.value.trim()) { event.preventDefault(); submitSearch(); }
    });
    searchLayer.querySelector('.ht-search-submit').addEventListener('click', submitSearch);
    searchLayer.querySelector('.ht-search-close').addEventListener('click', closeSearch);
    searchLayer.querySelector('.ht-search-account').addEventListener('click', () => { closeSearch(); document.querySelector('.header-account')?.click(); });
    searchLayer.querySelector('.ht-search-menu').addEventListener('click', () => { closeSearch(); document.querySelector('.menu-toggle')?.click(); });
    searchLayer.addEventListener('click', event => {
      const link = event.target.closest('a[data-ht-route], a.ht-search-result');
      if (!link) return;
      event.preventDefault();
      const href = link.getAttribute('href');
      closeSearch();
      route(href);
      if (href === '/program') window.setTimeout(() => document.getElementById('program-search')?.focus(), 100);
    });
    renderSearch();
  }

  function replyFor(question) {
    const q = normalise(question);
    if (!q) return 'Skriv et spørsmål om HamarTech, spill, KI, e-sport eller praktisk informasjon, så hjelper jeg deg.';
    if (/^(hei|heisann|hallo|god dag|god morgen|god kveld)\b/.test(q)) return 'Hei! Hva lurer du på? Jeg kan forklare programmet, aktivitetene, Min side og det praktiske.';
    if (/takk|tusen takk/.test(q)) return 'Bare hyggelig! Hvis du vil, kan jeg også hjelpe deg med en bestemt aktivitet eller praktisk informasjon.';
    if (/hvem|aldersgrense|alder|ungdom|barn|voksen|delta|passer/.test(q)) return 'HamarTech: Spill er planlagt for ungdom i alderen 13–17 år fra Hamarregionen. Uka er beregnet for ungdom mellom 13 og 17 år.';
    if (/kode|programmer|nybegyn|forkunn|erfaring|utstyr|ta med/.test(q)) return 'Du trenger ikke kunne kode. Aktivitetene kan gjennomføres med papir, tegning, idé- og oppgavekort; eventuell bruk av utstyr eller verktøy må avklares.';
    if (/mandag/.test(q)) return 'Mandag 15. februar er det «Åpning og idéoppstart». Se programmet for klokkeslett.';
    if (/tirsdag/.test(q)) return 'Tirsdag står Mini Game Jam på programmet: lag en liten spillidé sammen, med papir eller en enkel spillmal. Du trenger ikke kunne kode.';
    if (/onsdag/.test(q)) return 'Onsdag 17. februar er det «KI for spillidéer» med idé- og oppgavekort. Se programmet for klokkeslett.';
    if (/torsdag/.test(q)) return 'Torsdag 18. februar er det en vennlig e-sportutfordring med små lag, samarbeid og fair play.';
    if (/fredag/.test(q)) return 'Fredag 19. februar er det spillkunst, lyd og visning. Det er frivillig å dele noe; du kan også bare se på.';
    if (/nar|dato|klokke|ukedag|tidspunkt|hvilken dag/.test(q)) return 'Programmet fordeler aktivitetene på mandag–fredag med tider mellom 16:00–18:00. Uke 7, 15.–19. februar 2027, er planlagt, men datoene og tidene må bekreftes. Se programmet for ukedagene.';
    if (/hvor|adresse|kart|vei|sted|parkering|reise|buss|tog|komme meg/.test(q)) return 'Møtestedet er Hamar Kulturhus, 2. etasje, Torggata 100 i Hamar. Åpne Kart for adresse og veibeskrivelse.';
    if (/pameld|registrering|er det apen.*(pameld|registrering)|kan jeg melde meg/.test(q)) return 'Påmeldingen åpner når registreringen er klar. Datoene er 15.–19. februar 2027.';
    if (/pris|billett|koster|betaling|pameld|bestill|plass/.test(q)) return 'Billetter er ikke i salg ennå. Datoer og pris publiseres når arrangementet er avklart.';
    if (/konto|min side|logg|passord|profil|lagre|interesse/.test(q)) return 'Åpne «Min side» i toppmenyen for å opprette profil eller logge inn. Der finner du lagrede aktiviteter og interessene dine. Bruk gjerne et kallenavn, og ikke legg inn sensitive opplysninger.';
    if (/tilgjengelig|rullestol|heis|universell|tilrettelegg|horsel|syn/.test(q)) return 'Tilrettelegging blir publisert når den er avklart. Se besøksinformasjonen på Kart-siden, og kontakt arrangøren når en kontaktperson er publisert.';
    if (/hvem.*arrang|arrangor|kontakt|samarbeid|partner|spillskolen|ktt|game collective/.test(q)) return 'HamarTech samler ungdom rundt spill, e-sport og kreativ teknologi.';
    if (/game jam|spilldesign|prototype|lag.*spill/.test(q)) return 'Mini Game Jam er planlagt på tirsdag: jobb sammen om en liten spillidé, og lag en papirskisse eller bruk en enkel spillmal. Du kan bidra med regler, tegning, lyd eller kode – ingen kodeerfaring trengs.';
    if (/vr|virtuell/.test(q)) return 'VR står ikke i prosjektplanen som en aktivitet. Onsdagens aktivitet handler om KI for spillidéer, med skolegodkjent verktøy eller papir.';
    if (/ki|kunstig intelligens|ai\b|figur|spillverden/.test(q)) return 'Onsdagens aktivitet bruker et godkjent verktøy eller ferdige oppgavekort til å finne ideer til en figur, verden eller historie. Ideene bearbeides sammen; papir er også et alternativ. Verktøy og eventuell gjest er ikke bekreftet.';
    if (/esport|e-sport|turnering|fair play|konkurr/.test(q)) return 'Torsdag står en lavterskel e-sportøkt på programmet i små lag, med samarbeid, pauser og fair play i fokus. Spill, utstyr og eventuell teknisk støtte er ikke fastsatt.';
    if (/kunst|tegning|lyd|visning|presenter|vise fram/.test(q)) return 'Fredag 19. februar er det spillkunst, lyd og visning. Det er helt greit å bare se på.';
    if (/program|aktivitet|skjer|arrangement|ukeplan/.test(q)) return 'Ukeprogrammet har en åpning og fire aktiviteter: Mini Game Jam, KI for spillidéer, vennlig e-sportutfordring og spillkunst, lyd og visning. Uke 7 · 15.–19. februar 2027 · Hamar Kulturhus.';
    if (/hamartech|prosjekt|om dere|om dette/.test(q)) return 'HamarTech samler ungdom i Hamarregionen rundt spill, e-sport og kreativ teknologi. Se «Om HamarTech» for mer informasjon.';
    if (/sporsmal|faq|hjelp/.test(q)) return 'Du kan også åpne siden «Spørsmål» for samlet praktisk informasjon. Jeg kan hjelpe videre her med program, sted, aktiviteter og konto.';
    return 'Jeg kan svare på det som er publisert om HamarTech, programmet, spilldesign, KI, e-sport, Min side og besøksinformasjon. Hvis du spør om noe som ikke er avklart, sier jeg fra i stedet for å gjette. Søk etter «Må jeg kunne kode?» eller «Hva skjer på tirsdag?».';
  }

  function addChatMessage(message, sender) {
    const row = document.createElement('p');
    row.className = `ht-chat-message ${sender}`;
    row.textContent = message;
    chatLayer.querySelector('.ht-chat-transcript').append(row);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function sendChat(question) {
    const text = question.trim();
    if (!text) return;
    addChatMessage(text, 'user');
    chatInput.value = '';
    window.setTimeout(() => addChatMessage(replyFor(text), 'assistant'), 180);
  }

  function buildChat() {
    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'ht-chat-launcher';
    launcher.setAttribute('aria-label', 'Åpne HamarTech-hjelpen');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.title = 'Åpne HamarTech-hjelpen';
    launcher.innerHTML = '<span class="ht-chat-icon" aria-hidden="true"><img src="./assets/hamartech-help-bubble.png?v=20261210-01" alt=""></span><span class="ht-chat-label">Hjelp</span>';
    chatLayer = document.createElement('section');
    chatLayer.className = 'ht-chat-layer';
    chatLayer.hidden = true;
    chatLayer.setAttribute('role', 'dialog');
    chatLayer.setAttribute('aria-label', 'Hjelp fra HamarTech');
    chatLayer.innerHTML = '<header class="ht-chat-brand"><a href="/" class="ht-chat-brandmark" aria-label="HamarTech"><img src="./assets/HamarTech-logo-brukerens-bilde-transparent.png" alt="HamarTech"></a><button type="button" aria-label="Lukk hjelpen">×</button></header><div class="ht-chat-log"><section class="ht-chat-home"><h2>Hei der!<br>Hva kan vi gjøre for deg?</h2><button class="ht-chat-ask-card" type="button"><span><b>Still et spørsmål</b><small>Spør om programmet, aktivitetene eller praktisk informasjon</small></span><span aria-hidden="true">›</span></button><section class="ht-chat-helpbox" aria-label="Søk etter hjelp"><label class="sr-only" for="ht-chat-search">Søk etter hjelp</label><div class="ht-chat-search"><input id="ht-chat-search" placeholder="Søk etter hjelp" autocomplete="off"><span aria-hidden="true">⌕</span></div><div class="ht-chat-suggestions"><button type="button">Må jeg kunne kode?</button><button type="button">Hva skjer på tirsdag?</button><button type="button">Er påmeldingen åpen?</button><button type="button">Hvor møtes vi?</button><p class="ht-chat-empty" hidden>Ingen treff. Prøv et annet søkeord.</p></div></section></section><div class="ht-chat-transcript" aria-live="polite" aria-relevant="additions text"></div></div><form class="ht-chat-form"><label class="sr-only" for="ht-chat-input">Skriv spørsmålet ditt</label><input id="ht-chat-input" placeholder="Skriv et spørsmål …" autocomplete="off"><button type="submit" aria-label="Send spørsmål"><svg viewBox="0 0 24 24" focusable="false"><path d="M12 17V7m-5 5 5-5 5 5"/></svg></button></form><nav class="ht-chat-tabs" aria-label="Hjelpepanelet"><button type="button" data-chat-tab="home" aria-current="page"><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></span><b>Hjem</b></button><button type="button" data-chat-tab="messages"><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.5a2.5 2.5 0 0 1-1-2z"/><path d="M8 8h8M8 12h6"/></svg></span><b>Meldinger</b></button><button type="button" data-chat-tab="help"><span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 1 1 4 1.8c-1.2.9-1.7 1.2-1.7 2.7M12 17h.01"/></svg></span><b>Hjelp</b></button></nav>';
    fixFileAssets(chatLayer);
    document.body.append(launcher, chatLayer);
    chatLog = chatLayer.querySelector('.ht-chat-log');
    chatInput = chatLayer.querySelector('#ht-chat-input');
    const helpSearch = chatLayer.querySelector('#ht-chat-search');
    const suggestionButtons = [...chatLayer.querySelectorAll('.ht-chat-suggestions button')];
    const noSuggestions = chatLayer.querySelector('.ht-chat-empty');
    const filterSuggestions = () => {
      const query = normalise(helpSearch.value);
      let visible = 0;
      suggestionButtons.forEach(button => {
        const match = !query || normalise(button.textContent || '').includes(query);
        button.hidden = !match;
        if (match) visible += 1;
      });
      noSuggestions.hidden = !query || visible > 0;
    };
    const setChatOpen = open => {
      chatLayer.hidden = !open;
      launcher.setAttribute('aria-expanded', String(open));
      launcher.setAttribute('aria-label', open ? 'Lukk HamarTech-hjelpen' : 'Åpne HamarTech-hjelpen');
      launcher.title = open ? 'Lukk HamarTech-hjelpen' : 'Åpne HamarTech-hjelpen';
      launcher.classList.toggle('is-open', open);
      launcher.querySelector('.ht-chat-icon').innerHTML = open ? '<img src="./assets/hamartech-help-close.svg?v=20261210-01" alt="">' : '<img src="./assets/hamartech-help-bubble.png?v=20261210-01" alt="">';
      launcher.querySelector('.ht-chat-label').textContent = open ? 'Lukk' : 'Hjelp';
    };
    const close = () => { setChatOpen(false); launcher.focus(); };
    launcher.addEventListener('click', () => {
      const opening = chatLayer.hidden;
      setChatOpen(opening);
    });
    chatLayer.querySelector('.ht-chat-ask-card').addEventListener('click', () => chatInput.focus());
    chatLayer.querySelector('header button').addEventListener('click', close);
    chatLayer.querySelectorAll('.ht-chat-suggestions button').forEach(button => button.addEventListener('click', () => sendChat(button.textContent || '')));
    helpSearch.addEventListener('input', filterSuggestions);
    helpSearch.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      const query = helpSearch.value.trim();
      if (query) { helpSearch.value = ''; filterSuggestions(); sendChat(query); }
    });
    chatLayer.querySelectorAll('[data-chat-tab]').forEach(button => button.addEventListener('click', () => {
      chatLayer.querySelectorAll('[data-chat-tab]').forEach(tab => { tab.removeAttribute('aria-current'); tab.classList.remove('active'); });
      button.setAttribute('aria-current', 'page');
      button.classList.add('active');
      if (button.dataset.chatTab === 'messages') { chatLog.scrollTop = chatLog.scrollHeight; chatInput.focus(); }
      else if (button.dataset.chatTab === 'help') helpSearch.focus();
      else { helpSearch.value = ''; filterSuggestions(); chatLog.scrollTo({ top: 0, behavior: 'smooth' }); }
    }));
    chatLayer.querySelector('form').addEventListener('submit', event => { event.preventDefault(); sendChat(chatInput.value); });
  }

  window.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const searchLink = target?.closest('a.nav-search, a.mega-search-link, a[href="/program"]');
    if (searchLink) {
      const isSearch = searchLink.matches('a.nav-search, a.mega-search-link') || (searchLink.textContent || '').trim().toLocaleLowerCase('no').startsWith('søk');
      if (!isSearch) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      window.setTimeout(openSearch, 0);
      return;
    }
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    closeSearch();
    if (chatLayer && !chatLayer.hidden) {
      chatLayer.hidden = true;
      const launcher = document.querySelector('.ht-chat-launcher');
      launcher?.setAttribute('aria-expanded', 'false');
      launcher?.setAttribute('aria-label', 'Åpne HamarTech-hjelpen');
      if (launcher) { launcher.title = 'Åpne HamarTech-hjelpen'; launcher.classList.remove('is-open'); const icon = launcher.querySelector('.ht-chat-icon'); if (icon) icon.innerHTML = '<img src="./assets/hamartech-help-bubble.png?v=20261210-01" alt="">'; }
      const label = launcher?.querySelector('.ht-chat-label');
      if (label) label.textContent = 'Hjelp';
    }
  });

  buildSearch();
  buildChat();
})();



