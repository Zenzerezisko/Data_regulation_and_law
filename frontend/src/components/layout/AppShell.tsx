import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowLeftRight, ChevronLeft, Compass, FilePlus2, FileText, Globe2, Menu, Search, Settings2, Shield } from 'lucide-react';
import clsx from 'clsx';
import { useAssessmentList } from '../../hooks/useAssessments';
import { useCountryLookup } from '../../hooks/useCountries';

const nav = [
  { label: 'Overview', to: '/', icon: Compass },
  { label: 'New assessment', to: '/assessments/new', icon: FilePlus2 },
  { label: 'Assessments', to: '/assessments', icon: FileText },
  { label: 'Global transfer map', to: '/map', icon: Globe2 },
  { label: 'Vendor intelligence', to: '/vendors', icon: ArrowLeftRight },
  { label: 'Risk analysis', to: '/risk', icon: AlertTriangle },
  { label: 'Legal framework', to: '/legal', icon: Shield },
  { label: 'Settings', to: '/settings', icon: Settings2 },
];

/** One menu item per page: "/assessments/new" must not also light up "Assessments". */
export function isNavActive(to: string, pathname: string) {
  if (to === '/' || to === '/assessments/new') return pathname === to;
  if (to === '/assessments') return pathname === to || (pathname.startsWith('/assessments/') && pathname !== '/assessments/new');
  return pathname === to || pathname.startsWith(`${to}/`);
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const currentPage = nav.find((item) => isNavActive(item.to, pathname))?.label ?? 'Overview';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const assessments = useAssessmentList(0, 100);
  const countries = useCountryLookup();
  const matches = (assessments.data?.items ?? []).filter((item) => `${item.vendor_name} ${countries.label(item.vendor_country)} ${item.title}`.toLowerCase().includes(search.toLowerCase())).slice(0, 6);
  return <div className="app-shell"><CursorRing />
    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={clsx('sidebar', collapsed && 'sidebar-collapsed', mobileOpen && 'sidebar-mobile-open')} aria-label="Main navigation">
      <div className="brand"><div className="brand-mark"><Globe2 size={20} /></div>{!collapsed && <div><strong>Northstar</strong><small>DATA INTELLIGENCE</small></div>}<button className="icon-button collapse-button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}><ChevronLeft size={16} /></button></div>
      <nav className="main-nav" aria-label="Pages">{nav.map(({ label, to, icon: Icon }) => { const active = isNavActive(to, pathname); return <Link key={to} to={to} title={collapsed ? label : undefined} aria-current={active ? 'page' : undefined} onClick={() => setMobileOpen(false)} className={clsx('nav-item', active && 'nav-active')}><Icon size={18} /><span>{label}</span></Link>; })}</nav>
      {!collapsed && <div className="sidebar-bottom"><div className={`system-status ${assessments.isError ? 'system-error' : ''}`}><span className={assessments.isSuccess ? 'live-dot' : 'connection-dot'} /><div><strong>{assessments.isLoading ? 'Connecting…' : assessments.isSuccess ? 'API connected' : 'API unavailable'}</strong><small>Assessment service reachability</small></div></div></div>}
    </aside>
    <main className="main-column">
      <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><div className="breadcrumb"><strong>{currentPage}</strong></div><div className="topbar-tools"><div className="global-search"><label className="search-box"><Search size={16} /><input ref={searchRef} type="search" placeholder="Search assessments" aria-label="Search assessments" value={search} onFocus={() => setSearchOpen(true)} onChange={(event) => { setSearch(event.target.value); setSearchOpen(true); }} onKeyDown={(event) => { if (event.key === 'Escape') setSearchOpen(false); }} /><kbd aria-hidden="true">{isMac ? '⌘ K' : 'Ctrl K'}</kbd></label>{searchOpen && search && <div className="search-results">{matches.length ? matches.map((item) => <NavLink key={item.assessment_id} to={`/assessments/${item.assessment_id}`} onClick={() => { setSearchOpen(false); setSearch(''); }}><strong>{item.vendor_name}</strong><small>{item.title} · {countries.label(item.vendor_country)}</small></NavLink>) : <div className="search-no-results">{assessments.isLoading ? 'Searching saved assessments…' : 'No matching saved assessments'}</div>}</div>}</div></div></header>
      <aside className="demo-notice" role="note" aria-label="Demo notice"><AlertTriangle size={16} aria-hidden="true" /><p><strong>Demo: do not enter real personal data.</strong> There is no login yet. Anyone with the link can see saved assessments.</p></aside>
      <div className="page-content">{children}</div>
      <footer className="global-disclaimer"><Shield size={13} /><span>Indicative analysis to support professional review; not legal advice.</span><span className="footer-right"><Activity size={13} /> Decision support · Not a certification</span></footer>
    </main>
  </div>;
}

function CursorRing() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0; let x = -100; let y = -100; let tx = x; let ty = y;
    const move = (event: PointerEvent) => { tx = event.clientX; ty = event.clientY; const target = document.elementFromPoint(tx, ty)?.closest<HTMLElement>('[data-cursor]'); if (ref.current) ref.current.dataset.state = target?.dataset.cursor ?? 'action'; };
    const animate = () => { x += (tx - x) * 0.18; y += (ty - y) * 0.18; if (ref.current) ref.current.style.transform = `translate3d(${x}px,${y}px,0)`; frame = requestAnimationFrame(animate); };
    window.addEventListener('pointermove', move, { passive: true }); frame = requestAnimationFrame(animate);
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(frame); };
  }, []);
  return <div className="cursor-ring" ref={ref} aria-hidden="true" />;
}
