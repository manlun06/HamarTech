import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import MapPanel from './MapPanel';

type Activity = {
  id: string;
  day: string;
  shortDay: string;
  time: string;
  title: string;
  kind: string;
  summary: string;
  details: string;
  image: string;
  imageAlt: string;
  keywords: string[];
};

type User = { id: string; displayName: string; username: string; createdAt: string };
type Registration = { id: string; userId: string; eventId: string; createdAt: string; event?: { title: string; day: string; time: string } };
type AuthResponse = { user: User; registrations: Registration[]; recoveryCode?: string };
type AccountResponse = { user: User | null; registrations: Registration[]; recoveryCode?: string };
type AuthMode = 'login' | 'register' | 'recover';

const asset = (name: string) => `${import.meta.env.BASE_URL}assets/${name}`;
const apiUrl = (path: string) => `${import.meta.env.BASE_URL}api/${path}`;
const staticPages = import.meta.env.VITE_STATIC_PAGES === 'true';

const activities: Activity[] = [
  {
    id: 'kickoff', day: 'Mandag', shortDay: 'MAN', time: '16:00–17:00', title: 'Åpning og presentasjon', kind: 'Møteplass',
    summary: 'Bli kjent med HamarTech og utforsk ukas ideer.',
    details: 'En kort, åpen introduksjon til HamarTech:Spill og ukas aktiviteter. Se hva som skjer innen spill, KI, VR og web, og finn ut hva du har lyst til å prøve.',
    image: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Illustrasjonsfoto av et kreativt samarbeid rundt teknologi', keywords: ['åpning', 'start', 'presentasjon'],
  },
  {
    id: 'game-jam', day: 'Tirsdag', shortDay: 'TIR', time: '16:00–18:00', title: 'HamarTech Game Jam', kind: 'Spilldesign',
    summary: 'Finn på en spillidé og lag en liten prototype sammen.',
    details: 'Jobb i små lag med en enkel spillmal. Velg en idé, lag noen regler og prøv en spillbar skisse. Du kan bidra med spilldesign, grafikk, lyd eller kode.',
    image: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Illustrasjonsfoto av fargerik spillteknologi', keywords: ['spill', 'gaming', 'game jam', 'prototype'],
  },
  {
    id: 'ki-vr', day: 'Onsdag', shortDay: 'ONS', time: '16:00–18:00', title: 'KI-lab og VR Experience', kind: 'KI og VR',
    summary: 'Utforsk digitale verdener og prøv KI på en trygg måte.',
    details: 'Lag ideer til figurer og verdener med ferdige oppgavekort. Prøv VR dersom godkjent utstyr og veiledning er tilgjengelig. Snakk sammen om kildekritikk, personvern og pauser.',
    image: 'https://images.unsplash.com/photo-1535223289827-42f1e9919769?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Illustrasjonsfoto av VR og digital teknologi', keywords: ['KI', 'kunstig intelligens', 'VR', 'virtuell virkelighet'],
  },
  {
    id: 'web-esport', day: 'Torsdag', shortDay: 'TOR', time: '16:00–18:00', title: 'E-sport og nettsideverksted', kind: 'Web og spill',
    summary: 'Spill fair og bygg en enkel side med din egen idé.',
    details: 'Prøv en vennlig spillutfordring med tydelige regler og fair play. I webverkstedet kan du skissere og bygge en enkel nettside med overskrift, tekst, bilde og lenker.',
    image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Illustrasjonsfoto av en laptop i bruk', keywords: ['web', 'nettside', 'HTML', 'e-sport', 'spill'],
  },
  {
    id: 'showcase', day: 'Fredag', shortDay: 'FRE', time: '16:00–18:00', title: 'Visning og avslutning', kind: 'Del og lær',
    summary: 'Vis fram en idé, spillprototype eller digital skisse.',
    details: 'Avslutt uka med å teste og vise fram ideer som deltakerne selv ønsker å dele. Gi hverandre konkrete og hyggelige tilbakemeldinger. Det er helt greit å bare komme og se.',
    image: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Illustrasjonsfoto av et arrangement med lys og publikum', keywords: ['visning', 'avslutning', 'presentasjon', 'demo'],
  },
];

const categories = ['Alle', 'Møteplass', 'Spilldesign', 'KI og VR', 'Web og spill', 'Del og lær'];
const ideaPrompts = [
  'Hvordan kan en nettside hjelpe nye elever med å finne fram på skolen?',
  'Lag en liten spillidé som viser fram et sted i Hamar.',
  'Tegn en app som gjør det enklere å oppdage aktiviteter i nærheten.',
  'Hvordan kan KI hjelpe deg med å finne på en spillfigur?',
  'Skissér en digital løsning som gjør det lettere å dele utstyr.',
];

async function request<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Kunne ikke fullføre handlingen.');
  return result as T;
}

function readSaved(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem('hamartech-saved') || '[]');
    return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
  } catch { return []; }
}

function App() {
  const [query, setQuery] = useState('');
  const [day, setDay] = useState('Alle dager');
  const [category, setCategory] = useState('Alle');
  const [saved, setSaved] = useState<string[]>(readSaved);
  const [onlySaved, setOnlySaved] = useState(false);
  const [selected, setSelected] = useState<Activity | null>(null);
  const [idea, setIdea] = useState('');
  const [openFaq, setOpenFaq] = useState<string | null>('when');
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authForm, setAuthForm] = useState({ displayName: '', username: '', password: '', recoveryCode: '', newPassword: '', accepted: false });
  const [user, setUser] = useState<User | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [apiReady, setApiReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [toast, setToast] = useState('');
  const [pendingEvent, setPendingEvent] = useState<string | null>(null);

  const visible = useMemo(() => activities.filter(item => {
    const searchable = `${item.title} ${item.kind} ${item.summary} ${item.day} ${item.keywords.join(' ')}`.toLocaleLowerCase('no');
    return (!query || searchable.includes(query.toLocaleLowerCase('no')))
      && (day === 'Alle dager' || item.day === day)
      && (category === 'Alle' || item.kind === category)
      && (!onlySaved || saved.includes(item.id));
  }), [query, day, category, onlySaved, saved]);

  useEffect(() => {
    try { localStorage.setItem('hamartech-saved', JSON.stringify(saved)); } catch { /* Favorites still work for this visit. */ }
  }, [saved]);

  useEffect(() => {
    if (staticPages) return;
    let active = true;
    request<AccountResponse>('me').then(data => {
      if (!active) return;
      setUser(data.user);
      setRegistrations(data.registrations || []);
      setApiReady(true);
    }).catch(() => { if (active) setApiReady(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
    elements.forEach(element => { element.classList.add('reveal-pending'); observer.observe(element); });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setSelected(null); setAccountOpen(false); setMenuOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('modal-open', accountOpen || Boolean(selected) || menuOpen);
    return () => document.body.classList.remove('modal-open');
  }, [accountOpen, selected, menuOpen]);

  const toggleSaved = (id: string) => setSaved(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const showMessage = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 3600); };
  const openAccount = (mode: AuthMode = 'login') => {
    setAuthMode(user ? 'login' : mode);
    setAccountError('');
    if (user) setAuthForm(current => ({ ...current, displayName: user.displayName, username: user.username }));
    setAccountOpen(true);
    setMenuOpen(false);
  };

  async function updateAuth(data: AuthResponse, newRecoveryCode = '') {
    setUser(data.user);
    setRegistrations(data.registrations || []);
    setApiReady(true);
    if (newRecoveryCode) setRecoveryCode(newRecoveryCode);
    if (pendingEvent) {
      const eventId = pendingEvent;
      setPendingEvent(null);
      setAccountOpen(false);
      await registerInterest(eventId, data.user);
    }
  }

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setAccountError('');
    try {
      if (authMode === 'login') {
        const data = await request<AuthResponse>('auth/login', { username: authForm.username, password: authForm.password });
        await updateAuth(data);
        setAccountOpen(false);
        showMessage(`Velkommen tilbake, ${data.user.displayName}.`);
      } else if (authMode === 'register') {
        if (!authForm.accepted) throw new Error('Du må bekrefte at du har lest informasjonen om kontoen.');
        const data = await request<AuthResponse>('auth/register', { displayName: authForm.displayName, username: authForm.username, password: authForm.password });
        await updateAuth(data, data.recoveryCode || '');
        showMessage('Kontoen er opprettet. Lagre gjenopprettingskoden.');
      } else {
        const data = await request<AuthResponse>('auth/recover', { username: authForm.username, recoveryCode: authForm.recoveryCode, newPassword: authForm.newPassword });
        await updateAuth(data, data.recoveryCode || '');
        showMessage('Passordet er byttet. Lagre den nye gjenopprettingskoden.');
      }
      setAuthForm(current => ({ ...current, password: '', recoveryCode: '', newPassword: '' }));
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : 'Kunne ikke fullføre handlingen.');
    } finally { setBusy(false); }
  }

  async function registerInterest(eventId: string, currentUser = user) {
    if (!currentUser) {
      setPendingEvent(eventId);
      openAccount('login');
      return;
    }
    setBusy(true);
    try {
      const data = await request<{ registrations: Registration[] }>(`events/${eventId}/registration`, {}, 'POST');
      setRegistrations(data.registrations);
      showMessage('Interessen din er lagret på kontoen.');
    } catch (error) {
      if (error instanceof Error && error.message.includes('Logg inn')) {
        setPendingEvent(eventId);
        setUser(null);
        openAccount('login');
      } else showMessage(error instanceof Error ? error.message : 'Kunne ikke lagre interessen.');
    } finally { setBusy(false); }
  }

  async function cancelInterest(eventId: string) {
    setBusy(true);
    try {
      const data = await request<{ registrations: Registration[] }>(`events/${eventId}/registration`, {}, 'DELETE');
      setRegistrations(data.registrations);
      showMessage('Interessen er fjernet fra kontoen.');
    } catch (error) { setAccountError(error instanceof Error ? error.message : 'Kunne ikke fjerne interessen.'); }
    finally { setBusy(false); }
  }

  async function saveAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setAccountError('');
    try {
      const data = await request<{ user: User }>('account', { displayName: authForm.displayName, username: authForm.username }, 'PATCH');
      setUser(data.user); showMessage('Kontoinformasjonen er oppdatert.');
    } catch (error) { setAccountError(error instanceof Error ? error.message : 'Kunne ikke oppdatere kontoen.'); }
    finally { setBusy(false); }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setAccountError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await request<{ ok: boolean }>('account/password', { currentPassword: form.get('currentPassword'), newPassword: form.get('newPassword') }, 'PUT');
      formElement.reset(); showMessage('Passordet er oppdatert.');
    } catch (error) { setAccountError(error instanceof Error ? error.message : 'Kunne ikke endre passordet.'); }
    finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    try {
      await request<{ ok: boolean }>('auth/logout', {});
      setUser(null); setRegistrations([]); setRecoveryCode(''); setAccountOpen(false); showMessage('Du er logget ut.');
    } catch (error) { setAccountError(error instanceof Error ? error.message : 'Kunne ikke logge ut.'); }
    finally { setBusy(false); }
  }

  async function deleteAccount() {
    const password = window.prompt('Skriv inn passordet for å slette kontoen og interessene dine.');
    if (!password) return;
    setBusy(true); setAccountError('');
    try {
      await request<{ ok: boolean }>('account', { password }, 'DELETE');
      setUser(null); setRegistrations([]); setRecoveryCode(''); setAccountOpen(false); showMessage('Kontoen og interessene er slettet.');
    } catch (error) { setAccountError(error instanceof Error ? error.message : 'Kunne ikke slette kontoen.'); }
    finally { setBusy(false); }
  }

  async function copyRecoveryCode() {
    try { await navigator.clipboard.writeText(recoveryCode); showMessage('Gjenopprettingskoden er kopiert.'); }
    catch { showMessage('Marker og kopier gjenopprettingskoden manuelt.'); }
  }

  function openActivity(id: string) { setSelected(activities.find(item => item.id === id) || null); }
  function navigateClose() { setMenuOpen(false); }

  return <div className="app-shell" id="top">
    <div className="announcement"><span className="announcement-dot"/><span><b>HamarTech 2027</b> · Program, dato og lokale er forslag som må bekreftes.</span><a href="#program">Se aktivitetene <span>↗</span></a></div>
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${menuOpen ? 'menu-expanded' : ''}`}>
      <a className="logo-link" href="#top" aria-label="HamarTech:Spill – til toppen"><img src={asset('HamarTech-logo-lys.png')} alt="HamarTech:Spill"/></a>
      <nav className={menuOpen ? 'main-nav open' : 'main-nav'} id="main-navigation" aria-label="Hovedmeny">
        <a href="#program" onClick={navigateClose}>Program</a>
        <a href="#kart" onClick={navigateClose}>Kart</a>
        <a href="#om" onClick={navigateClose}>Om HamarTech</a>
        <a href="#faq" onClick={navigateClose}>Spørsmål</a>
        <button className="mobile-account-link" onClick={() => openAccount()}>{user ? 'Min side' : 'Logg inn'}</button>
      </nav>
      <div className="header-actions">
        <button className="header-account" onClick={() => openAccount()}>{user ? <><span className="account-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span> Min side</> : <>Min side <span>↗</span></>}</button>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="main-navigation" aria-label={menuOpen ? 'Lukk meny' : 'Åpne meny'}><span/><span/></button>
      </div>
    </header>

    <main>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-inner">
          <div className="hero-copy" data-reveal>
            <div className="eyebrow"><span className="eyebrow-mark">HT</span> HAMARREGIONEN <i/> 2027</div>
            <h1 id="hero-title">Teknologi møter<br/><span>kreativitet.</span></h1>
            <p>Prøv nye verktøy, bygg egne ideer og opplev hvordan spill, KI, VR og web kan skape noe sammen.</p>
            <div className="hero-actions"><a className="button button-primary" href="#program">Utforsk programmet <span>↓</span></a><a className="button button-outline" href="#kart">Finn fram <img src={asset('map-pin.svg')} alt=""/></a></div>
            <div className="hero-note"><span className="hero-note-icon">✳</span><span>For ungdom og nysgjerrige skapere<br/><b>Ingen forkunnskaper trengs</b></span></div>
          </div>
          <div className="hero-visual" aria-label="Illustrasjonsfoto av kreativ teknologi og ungdomsaktiviteter" data-reveal>
            <img className="hero-image" src="https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1800&q=90" alt="" fetchPriority="high" onError={event => { event.currentTarget.style.display = 'none'; }}/>
            <div className="hero-image-shade"/>
            <div className="hero-visual-top"><span><i/> IDÉER BLIR TIL</span><span>HAMAR / 2027</span></div>
            <div className="hero-float hero-float-top"><span>01</span><b>SKISSER</b><small>Start med en idé</small></div>
            <div className="hero-float hero-float-bottom"><span>02</span><b>BYGG NOE</b><small>Spill · KI · VR · web</small></div>
            <div className="hero-visual-mark"><img src={asset('HamarTech-kontrollerikon.png')} alt=""/><span>SKAP SAMMEN</span></div>
            <div className="hero-visual-caption">ILLUSTRASJONSFOTO</div>
          </div>
        </div>
        <div className="hero-bottom"><span>HAMARTECH:SPILL</span><span>ET SKOLEPROSJEKT · PROGRAM ER FORSLAG</span><a href="#program" aria-label="Rull ned til programmet">↓</a></div>
      </section>

      <section className="quick-info" aria-label="Praktisk informasjon">
        <div className="quick-info-inner">
          <div><span className="quick-number">01</span><span><small>NÅR</small><b>Dato ikke fastsatt</b></span></div>
          <div><span className="quick-number">02</span><span><small>HVOR</small><b>Hamar Kulturhus · 2. etasje</b></span></div>
          <div><span className="quick-number">03</span><span><small>HVA</small><b>Spill og kreativ teknologi</b></span></div>
          <a href="#praktisk">Praktisk informasjon <span>↗</span></a>
        </div>
      </section>

      <section className="section-wrap program-section" id="program">
        <div className="section-heading" data-reveal><div><div className="section-kicker">LAG · TEST · UTFORSK</div><h2>Finn noe du vil lage.</h2><p>Fem forslag til aktiviteter som gjør teknologi lett å prøve.</p></div><a className="text-link" href="#om">Slik fungerer HamarTech <span>→</span></a></div>
        <div className="date-alert"><span className="date-alert-icon">i</span><p><b>Datoer og påmelding er ikke bekreftet.</b> Dagene og tidene under er forslag fra prosjektplanen. Derfor viser vi ingen kunstig nedtelling eller lovnad om plass.</p></div>
        <div className="program-toolbar">
          <label className="search-box"><img src={asset('search.svg')} alt=""/><span className="sr-only">Søk etter aktivitet</span><input placeholder="Søk etter aktivitet, dag eller tema" value={query} onChange={event => setQuery(event.target.value)}/>{query && <button onClick={() => setQuery('')} aria-label="Tøm søk">×</button>}</label>
          <button className={onlySaved ? 'saved-filter selected' : 'saved-filter'} onClick={() => setOnlySaved(!onlySaved)}><span>♡</span> Mine lagrede <b>{saved.length}</b></button>
        </div>
        <div className="filters-row"><div className="day-tabs" role="group" aria-label="Filtrer på dag">{['Alle dager', 'Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag'].map(item => <button key={item} className={day === item ? 'active' : ''} onClick={() => setDay(item)}>{item}</button>)}</div><label className="category-select"><span>Aktivitet</span><select value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option key={item} value={item}>{item === 'Alle' ? 'Alle typer' : item}</option>)}</select></label></div>
        <div className="results-line"><span>{visible.length} {visible.length === 1 ? 'aktivitet' : 'aktiviteter'}</span><span>Forslag til ukeprogram <i/> HamarTech 2027</span></div>
        {visible.length ? <div className="activity-grid">{visible.map(item => {
          const registered = registrations.some(registration => registration.eventId === item.id);
          return <ActivityCard key={item.id} item={item} saved={saved.includes(item.id)} registered={registered} busy={busy} onSave={() => toggleSaved(item.id)} onOpen={() => openActivity(item.id)} onRegister={() => registerInterest(item.id)}/>;
        })}</div> : <div className="empty-state"><span>⌕</span><b>Ingen aktiviteter traff søket.</b><button onClick={() => { setQuery(''); setDay('Alle dager'); setCategory('Alle'); setOnlySaved(false); }}>Vis hele programmet</button></div>}
        <div className="program-footnote"><img src={asset('info.svg')} alt=""/> Tidspunkt og aktiviteter er forslag. Endelig dato, kapasitet og ansvarlige må bekreftes.</div>
      </section>

      <section className="map-section" id="kart"><div className="section-wrap map-layout">
        <div className="map-copy" data-reveal><div className="section-kicker">UTFORSK HAMAR</div><h2>Finn veien til<br/>en ny idé.</h2><p>Møtestedet er i 2. etasje i Hamar Kulturhus — ikke Hamar bibliotek i et annet bygg. Kartet viser kulturhuset i sentrum.</p><div className="place-card"><span className="place-icon"><img src={asset('map-pin.svg')} alt=""/></span><div><b>Hamar Kulturhus · 2. etasje</b><span>Torggata 100, 2317 Hamar</span><small>Oppmøtested</small></div><a href="https://www.openstreetmap.org/?mlat=60.7952768&mlon=11.0652273#map=17/60.7952768/11.0652273" target="_blank" rel="noreferrer" aria-label="Åpne Hamar Kulturhus i OpenStreetMap">↗</a></div><a className="venue-link" href="https://www.hamar-kulturhus.no/" target="_blank" rel="noreferrer">Se besøksinformasjon fra Hamar Kulturhus <span>↗</span></a></div>
        <div className="map-content" data-reveal><MapPanel activities={activities.map(({ id, title, day, time }) => ({ id, title, day, time }))} onSelect={openActivity}/></div>
      </div></section>

      <section className="idea-section section-wrap" id="om"><div className="idea-copy" data-reveal><div className="section-kicker">DIN TUR TIL Å SKAPE</div><h2>En idé kan<br/>bli til noe mer.</h2><p>Du trenger ikke kunne alt på forhånd. Begynn med et spørsmål, lag en skisse og prøv deg fram.</p><button className="button button-primary" onClick={() => setIdea(ideaPrompts[Math.floor(Math.random() * ideaPrompts.length)])}>Gi meg en idé <span>✳</span></button></div><div className={idea ? 'idea-card generated' : 'idea-card'} data-reveal><div className="idea-card-top"><span><i/> IDÉVERKSTED</span><span>{idea ? 'NY UTFORDRING' : 'START HER'}</span></div>{idea ? <><p className="idea-prompt">{idea}</p><small>Skissér én skjerm eller én regel. Hva må brukeren forstå først?</small></> : <><div className="idea-orbit"><img src={asset('HamarTech-kontrollerikon.png')} alt=""/></div><p className="idea-prompt">En god digital idé<br/>begynner med et spørsmål.</p><small>Trykk på knappen for å få en kreativ utfordring.</small></>}</div></section>

      <section className="about-section"><div className="section-wrap about-layout"><div className="about-title" data-reveal><div className="section-kicker">TEKNOLOGI MØTER KREATIVITET</div><h2>Prøv. Lær.<br/>Lag sammen.</h2></div><div className="about-body" data-reveal><p>HamarTech:Spill er et forslag til en møteplass der folk kan utforske hvordan digitale opplevelser blir til. Her kan du prøve spilldesign, kunstig intelligens, VR, web og e-sport i et trygt og kreativt miljø.</p><div className="about-points"><div><b>01</b><span>For nybegynnere<br/>og nysgjerrige</span></div><div><b>02</b><span>Idéer på tvers<br/>av teknologi</span></div><div><b>03</b><span>Lokalt i<br/>Hamarregionen</span></div></div></div></div></section>

      <section className="practical-section section-wrap" id="praktisk"><div className="practical-intro" data-reveal><div className="section-kicker">FØR DU PLANLEGGER</div><h2>Det viktigste,<br/>helt åpent.</h2><p>Dette er en skoleprosjektversjon. Vi viser tydelig hva som er avklart og hva som gjenstår.</p></div><div className="practical-grid" data-reveal><article><span>01 / DATO</span><h3>Ikke fastsatt ennå</h3><p>Ukedager og klokkeslett er forslag. Endelige datoer må godkjennes.</p></article><article><span>02 / STED</span><h3>Hamar Kulturhus · 2. etasje</h3><p>Oppmøtestedet er i kulturhuset, ikke bibliotekbygget. Adressen er Torggata 100, 2317 Hamar.</p></article><article><span>03 / PÅMELDING</span><h3>{staticPages ? 'Reservevisning' : 'Lagre interesse'}</h3><p>{staticPages ? 'GitHub-versjonen viser aktiviteter, søk og kart. Konto og påmelding krever Node-serveren.' : 'Kontoen lagrer interessen din på serveren. Det er ikke en bekreftet plass eller billett.'}</p></article></div></section>

      <section className="faq-section" id="faq"><div className="section-wrap faq-layout"><div data-reveal><div className="section-kicker">GREIT Å VITE</div><h2>Spørsmål før<br/>du går i gang?</h2></div><div className="faq-list" data-reveal>
        <Faq id="when" open={openFaq} setOpen={setOpenFaq} question="Når arrangeres HamarTech?">Datoene er ikke bestemt. Ukedager og klokkeslett er foreløpige forslag fra prosjektplanen. Vi viser derfor ingen nedtelling.</Faq>
        <Faq id="place" open={openFaq} setOpen={setOpenFaq} question="Hvor møtes vi?">Oppmøtestedet er Hamar Kulturhus, 2. etasje, Torggata 100. Det er kulturhuset, ikke Hamar bibliotek i et annet bygg.</Faq>
        <Faq id="signup" open={openFaq} setOpen={setOpenFaq} question="Er interesseregistrering det samme som påmelding?">Nei. På Node-versjonen lagrer kontoen at du er interessert. Det reserverer ikke plass og er ikke en billett.{staticPages ? ' I GitHub-reservevisningen er konto og interesseregistrering slått av.' : ''}</Faq>
        <Faq id="account" open={openFaq} setOpen={setOpenFaq} question="Hvordan lagres kontoen min?">{staticPages ? 'GitHub-reservevisningen bruker ikke kontoer eller lagrer påmeldinger. Kontoer er tilgjengelige når Node-serveren kjører.' : 'Kontoen lagres av Node-serveren. Bruk et kallenavn, ikke fullt navn eller personlig informasjon. Gjenopprettingskoden vises bare når den lages eller byttes.'}</Faq>
        <Faq id="experience" open={openFaq} setOpen={setOpenFaq} question="Må jeg kunne kode fra før?">Nei. Aktivitetene starter med en enkel idé eller skisse. Du kan prøve mer hvis du har lyst, men erfaring er ikke et krav.</Faq>
      </div></div></section>
    </main>

    <footer className="site-footer"><div className="footer-top"><a href="#top" className="footer-logo"><img src={asset('HamarTech-logo-svart.png')} alt="HamarTech"/></a><div className="footer-tagline">Lær noe nytt.<br/><b>Lag noe sammen.</b></div><nav className="footer-links" aria-label="Bunnmeny"><a href="#program">Program</a><a href="#kart">Kart</a><a href="#praktisk">Praktisk</a><a href="#faq">Spørsmål</a></nav></div><div className="footer-bottom"><span>HAMARTECH:SPILL · HAMARREGIONEN</span><span>Skoleprosjekt · dato og program er forslag</span><a href="https://unsplash.com" target="_blank" rel="noreferrer">Illustrasjonsfoto: Unsplash ↗</a><a href="#top">Til toppen ↑</a></div></footer>

    {menuOpen && <button className="menu-backdrop" aria-label="Lukk meny" onClick={() => setMenuOpen(false)}/>}
    {toast && <div className="toast" role="status"><span>✓</span>{toast}</div>}
      {selected && <ActivityDialog item={selected} registered={registrations.some(registration => registration.eventId === selected.id)} busy={busy} staticPages={staticPages} onClose={() => setSelected(null)} onRegister={() => registerInterest(selected.id)}/>}
    {accountOpen && <AccountDialog
      user={user} registrations={registrations} recoveryCode={recoveryCode} mode={authMode} form={authForm} busy={busy} error={accountError} apiReady={apiReady} staticPages={staticPages}
      onMode={mode => { setAuthMode(mode); setAccountError(''); }}
      onForm={update => setAuthForm(current => ({ ...current, ...update }))}
      onClose={() => { setAccountOpen(false); setAccountError(''); }}
      onSubmit={submitAuth} onSave={saveAccount} onChangePassword={changePassword} onLogout={logout} onDelete={deleteAccount} onCancelInterest={cancelInterest} onCopyCode={copyRecoveryCode}
    />}
  </div>;
}

function ActivityCard({ item, saved, registered, busy, onSave, onOpen, onRegister }: { item: Activity; saved: boolean; registered: boolean; busy: boolean; onSave: () => void; onOpen: () => void; onRegister: () => void }) {
  return <article className="activity-card" data-reveal>
    <button className="activity-image" onClick={onOpen} aria-label={`Les mer om ${item.title}`}><img loading="lazy" src={item.image} alt={item.imageAlt} onError={event => { event.currentTarget.style.display = 'none'; }}/><span className="illustration-label">ILLUSTRASJONSFOTO</span><span className="activity-day"><b>{item.shortDay}</b><small>2027</small></span><span className="activity-image-arrow">↗</span></button>
    <div className="activity-card-content"><div className="activity-card-kicker"><span>{item.kind}</span><button className={saved ? 'save-button saved' : 'save-button'} onClick={onSave} aria-label={saved ? 'Fjern fra lagrede' : 'Lagre aktivitet'} title={saved ? 'Lagret' : 'Lagre'}>{saved ? '♥' : '♡'}</button></div><button className="activity-title-button" onClick={onOpen}><h3>{item.title}</h3></button><p>{item.summary}</p><div className="activity-meta"><span><img src={asset('calendar.svg')} alt=""/>{item.time}</span><span className="proposal-tag">Tidspunkt forslag</span></div><div className="activity-card-actions"><button className="text-link" onClick={onOpen}>Les mer <span>→</span></button><button className={registered ? 'interest-button is-registered' : 'interest-button'} onClick={onRegister} disabled={busy || registered}>{registered ? 'Interesse lagret ✓' : 'Meld interesse ↗'}</button></div></div>
  </article>;
}

function ActivityDialog({ item, registered, busy, staticPages, onClose, onRegister }: { item: Activity; registered: boolean; busy: boolean; staticPages: boolean; onClose: () => void; onRegister: () => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="activity-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={onClose} aria-label="Lukk">×</button><div className="modal-photo"><img src={item.image} alt={item.imageAlt} onError={event => { event.currentTarget.style.display = 'none'; }}/><span>ILLUSTRASJONSFOTO</span></div><div className="modal-content"><span className="activity-kind">{item.kind} · {item.day}</span><h2 id="modal-title">{item.title}</h2><p>{item.details}</p><div className="modal-meta"><span><img src={asset('calendar.svg')} alt=""/>{item.time} <small>forslag</small></span><span><img src={asset('map-pin.svg')} alt=""/>Hamar Kulturhus <small>2. etasje</small></span></div><p className="modal-warning">Dato og tidspunkt er forslag. Oppmøtestedet er Hamar Kulturhus, 2. etasje. Interesseregistrering gir ikke en reservert plass.</p>{staticPages && <p className="account-offline" role="status">Påmelding er ikke tilgjengelig i GitHub Pages-visningen.</p>}<button className="button button-primary modal-interest" disabled={busy || registered || staticPages} onClick={onRegister}>{registered ? 'Interesse lagret på Min side' : staticPages ? 'Påmelding krever Node-server' : 'Meld interesse'} <span>{registered ? '✓' : '↗'}</span></button></div></section></div>;
}

function AccountDialog({ user, registrations, recoveryCode, mode, form, busy, error, apiReady, staticPages, onMode, onForm, onClose, onSubmit, onSave, onChangePassword, onLogout, onDelete, onCancelInterest, onCopyCode }: {
  user: User | null; registrations: Registration[]; recoveryCode: string; mode: AuthMode; form: { displayName: string; username: string; password: string; recoveryCode: string; newPassword: string; accepted: boolean }; busy: boolean; error: string; apiReady: boolean; staticPages: boolean;
  onMode: (mode: AuthMode) => void; onForm: (update: Partial<typeof form>) => void; onClose: () => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; onSave: (event: React.FormEvent<HTMLFormElement>) => void; onChangePassword: (event: React.FormEvent<HTMLFormElement>) => void; onLogout: () => void; onDelete: () => void; onCancelInterest: (eventId: string) => void; onCopyCode: () => void;
}) {
  return <div className="modal-backdrop account-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title"><div className="account-dialog-head"><div><div className="section-kicker">HAMARTECH:SPILL</div><h2 id="account-title">{user ? 'Min side' : mode === 'register' ? 'Lag en konto' : mode === 'recover' ? 'Gjenopprett konto' : 'Logg inn'}</h2></div><button className="modal-close" onClick={onClose} aria-label="Lukk">×</button></div>
    {!apiReady && <div className="account-offline" role="status"><b>{staticPages ? 'Konto er ikke tilgjengelig i reservevisningen.' : 'Konto-serveren svarer ikke.'}</b><span>{staticPages ? 'GitHub Pages viser program, søk og kart. Innlogging og påmelding krever Node-versjonen.' : 'Start nettsiden med server.mjs eller Start nettsiden.bat, og prøv igjen.'}</span></div>}
    {error && <div className="form-error" role="alert">{error}</div>}
    {user ? <div className="account-content">
      <div className="account-welcome"><span className="account-avatar large">{user.displayName.slice(0, 1).toUpperCase()}</span><div><b>Hei, {user.displayName}</b><span>@{user.username}</span></div><button onClick={onLogout} disabled={busy}>Logg ut</button></div>
      {recoveryCode && <div className="recovery-panel"><b>Ta vare på gjenopprettingskoden</b><p>Den vises bare nå. Oppbevar den trygt; den kan brukes hvis du mister passordet.</p><code>{recoveryCode}</code><button onClick={onCopyCode}>Kopier kode</button></div>}
      <div className="account-columns"><div><h3>Mine interesser <span>{registrations.length}</span></h3>{registrations.length ? <div className="registration-list">{registrations.map(item => <article key={item.eventId}><div><b>{item.event?.title || activities.find(activity => activity.id === item.eventId)?.title}</b><span>{item.event?.day || activities.find(activity => activity.id === item.eventId)?.day} · interesse, ikke plassbestilling</span></div><button onClick={() => onCancelInterest(item.eventId)} disabled={busy} aria-label="Fjern interesse">×</button></article>)}</div> : <p className="account-empty">Du har ikke meldt interesse for noen aktiviteter ennå.</p>}</div>
        <div><h3>Kontoinformasjon</h3><form className="account-form" onSubmit={onSave}><label>Visningsnavn<input maxLength={50} value={form.displayName || user.displayName} onChange={event => onForm({ displayName: event.target.value })}/></label><label>Brukernavn<input minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" value={form.username || user.username} onChange={event => onForm({ username: event.target.value })}/></label><small>Bruk et kallenavn. Ikke legg inn fullt navn eller annen personlig informasjon.</small><button className="button button-primary" disabled={busy}>Lagre endringer <span>✓</span></button></form>
          <form className="account-form password-form" onSubmit={onChangePassword}><h3>Bytt passord</h3><label>Nåværende passord<input name="currentPassword" type="password" autoComplete="current-password" required/></label><label>Nytt passord<input name="newPassword" type="password" autoComplete="new-password" minLength={12} required/><small>Minst 12 tegn.</small></label><button className="button button-outline-dark" disabled={busy}>Oppdater passord</button></form></div></div>
      <div className="account-danger"><span>Konto og registreringer ligger lokalt på serveren.</span><button onClick={onDelete} disabled={busy}>Slett konto</button></div>
    </div> : <div className="account-content">
      <div className="auth-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => onMode('login')}>Logg inn</button><button className={mode === 'register' ? 'active' : ''} onClick={() => onMode('register')}>Opprett konto</button></div>
      {mode === 'recover' ? <form className="account-form auth-form" onSubmit={onSubmit}><p>Brukernavnet og gjenopprettingskoden du fikk da du opprettet kontoen.</p><label>Brukernavn<input autoComplete="username" minLength={3} maxLength={24} required value={form.username} onChange={event => onForm({ username: event.target.value })}/></label><label>Gjenopprettingskode<input autoComplete="off" required value={form.recoveryCode} onChange={event => onForm({ recoveryCode: event.target.value })}/></label><label>Nytt passord<input type="password" autoComplete="new-password" minLength={12} required value={form.newPassword} onChange={event => onForm({ newPassword: event.target.value })}/><small>Minst 12 tegn.</small></label><button className="button button-primary" disabled={busy || !apiReady}>Bytt passord <span>↗</span></button><button className="text-link auth-back" type="button" onClick={() => onMode('login')}>Tilbake til innlogging</button></form> : <form className="account-form auth-form" onSubmit={onSubmit}>
        {mode === 'register' && <label>Visningsnavn<input autoComplete="nickname" maxLength={50} required value={form.displayName} onChange={event => onForm({ displayName: event.target.value })}/></label>}
        <label>Brukernavn<input autoComplete="username" minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" required value={form.username} onChange={event => onForm({ username: event.target.value })}/><small>3–24 bokstaver, tall eller understrek.</small></label>
        <label>Passord<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 12 : 1} required value={form.password} onChange={event => onForm({ password: event.target.value })}/>{mode === 'register' && <small>Bruk minst 12 tegn.</small>}</label>
        {mode === 'register' && <label className="consent-check"><input type="checkbox" checked={form.accepted} onChange={event => onForm({ accepted: event.target.checked })}/><span>Jeg forstår at interessen min ikke er en plassbestilling, og at jeg må lagre gjenopprettingskoden.</span></label>}
        <button className="button button-primary" disabled={busy || !apiReady}>{mode === 'register' ? 'Opprett konto' : 'Logg inn'} <span>↗</span></button>
        {mode === 'login' && <button type="button" className="text-link auth-back" onClick={() => onMode('recover')}>Glemt passord? Bruk gjenopprettingskode →</button>}
        <p className="privacy-note">Ingen e-post eller fullt navn trengs. Konto og interesseliste lagres av Node-serveren for dette skoleprosjektet. Bruk et kallenavn.</p>
      </form>}
    </div>}
  </section></div>;
}

function Faq({ id, open, setOpen, question, children }: { id: string; open: string | null; setOpen: (id: string | null) => void; question: string; children: ReactNode }) {
  const isOpen = open === id;
  return <article className={isOpen ? 'faq-item open' : 'faq-item'}><button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : id)}><span>{question}</span><b>{isOpen ? '−' : '+'}</b></button>{isOpen && <p>{children}</p>}</article>;
}

export default App;
