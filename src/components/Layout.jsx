import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Library,
  BookMarked,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Feather,
  BarChart3,
  Target,
  Settings,
  Search,
  Plus,
  Sun,
  Moon,
  Menu,
  X,
  Shuffle,
  User,
  Download,
  Globe,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useLibrary } from '../context/LibraryContext';
import { useToast } from '../context/ToastContext';
import { SEARCH_GENRE_PREFERENCES } from '../utils/bookHelpers';
import BookFormModal from './BookFormModal';
import RandomPickerModal from './RandomPickerModal';
import SearchBarSuggestions from './SearchBarSuggestions';

const NAV_PRIMARY = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/library', label: 'My Library', icon: Library },
  { to: '/bookshelf', label: 'Bookshelf', icon: BookMarked },
  { to: '/explore', label: 'Explore Online', icon: Globe },
];

const NAV_SHELVES = [
  { to: '/currently-reading', label: 'Currently Reading', icon: BookOpen },
  { to: '/want-to-read', label: 'Want to Read', icon: Bookmark },
  { to: '/completed', label: 'Completed', icon: CheckCircle2 },
];

const NAV_CHAMBER = [
  { to: '/journal', label: 'Reading Journal', icon: Feather },
  { to: '/statistics', label: 'Statistics', icon: BarChart3 },
  { to: '/goals', label: 'Reading Goals', icon: Target },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout({ children }) {
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const {
    books,
    journalEntries,
    goals,
    globalSearch,
    setGlobalSearch,
    profile,
  } = useLibrary();
  const navigate = useNavigate();
  const location = useLocation();
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchGenre, setSearchGenre] = useState('');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  useEffect(() => {
    if (location.pathname === '/explore') {
      const params = new URLSearchParams(location.search);
      setSearchGenre(params.get('genre') || '');
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSuggestionsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileNavOpen(false);
        setSuggestionsOpen(false);
      }
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  function navigateToExplore(queryVal = globalSearch, genreVal = searchGenre) {
    const params = new URLSearchParams();
    const trimmed = (queryVal || '').trim();
    if (trimmed) params.set('q', trimmed);
    if (genreVal) params.set('genre', genreVal);
    setSuggestionsOpen(false);
    navigate(params.toString() ? `/explore?${params.toString()}` : '/explore');
  }

  function handleSearchChange(val) {
    setGlobalSearch(val);
    if (location.pathname !== '/explore') {
      setSuggestionsOpen(true);
    }
  }

  function handleSearchGenreChange(nextGenre, keepDropdown = false) {
    setSearchGenre(nextGenre);
    if (keepDropdown) {
      setSuggestionsOpen(true);
      return;
    }
    if (nextGenre) {
      navigateToExplore(globalSearch, nextGenre);
    } else if (location.pathname === '/explore') {
      navigateToExplore(globalSearch, '');
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (globalSearch.trim() || searchGenre) {
      navigateToExplore(globalSearch, searchGenre);
    } else {
      setSuggestionsOpen(false);
      navigate('/explore');
    }
  }

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      library: 'The Ink Chamber',
      books,
      journalEntries,
      goals,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `the-ink-chamber-archive-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setProfileMenuOpen(false);
    showToast('Exported full library archive as JSON.');
  }

  const initials = (profile?.name || 'Reader')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="chamber-shell">
      <div
        className={`chamber-mobile-overlay ${mobileNavOpen ? 'open' : ''}`}
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
      />

      <aside className={`chamber-sidebar ${mobileNavOpen ? 'open' : ''}`} aria-label="Primary Sidebar Navigation">
        <div className="chamber-brand d-flex align-items-start justify-content-between">
          <div>
            <h1 className="chamber-brand-title">THE INK CHAMBER</h1>
            <p className="chamber-brand-tagline">A Library of Your Own</p>
          </div>
          <button
            type="button"
            aria-label="Close navigation drawer"
            className="btn-icon-square d-lg-none"
            style={{ width: '34px', height: '34px' }}
            onClick={() => setMobileNavOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="chamber-nav-list" aria-label="Library Sections">
          <div className="chamber-nav-group-label">Sanctuary</div>
          {NAV_PRIMARY.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) => `chamber-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="chamber-nav-divider" />
          <div className="chamber-nav-group-label">Shelves</div>
          {NAV_SHELVES.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) => `chamber-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="chamber-nav-divider" />
          <div className="chamber-nav-group-label">Chronicle</div>
          {NAV_CHAMBER.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) => `chamber-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3" style={{ borderTop: '1px solid var(--border-hairline)' }}>
          <button
            type="button"
            className="btn-chamber-ghost w-100 justify-content-start"
            onClick={() => {
              setMobileNavOpen(false);
              setPickerOpen(true);
            }}
          >
            <Shuffle size={16} style={{ color: 'var(--accent-gold)' }} />
            <span>Random Book Picker</span>
          </button>
        </div>
      </aside>

      <div className="chamber-main-wrap">
        <header className="chamber-topbar">
          <form
            ref={searchContainerRef}
            onSubmit={handleSearchSubmit}
            className="position-relative d-flex align-items-center gap-2 flex-grow-1"
            style={{ maxWidth: '680px' }}
          >
            <button
              type="button"
              aria-label="Open navigation menu"
              className="btn-icon-square d-lg-none flex-shrink-0"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={18} />
            </button>

            <div className="position-relative flex-grow-1 min-w-0">
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Global library and web search"
                className="form-control chamber-input"
                style={{ paddingLeft: '36px', paddingRight: globalSearch ? '34px' : '12px', height: '38px' }}
                placeholder="Search books, authors, or pick a genre... (/)"
                value={globalSearch}
                onFocus={() => {
                  if (location.pathname !== '/explore') setSuggestionsOpen(true);
                }}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
              {globalSearch && (
                <button
                  type="button"
                  aria-label="Clear global search"
                  onClick={() => setGlobalSearch('')}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 0,
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    padding: '4px',
                    display: 'inline-flex',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              aria-label="Search genre preference"
              className="form-select chamber-input d-none d-md-block flex-shrink-0"
              style={{ width: '164px', height: '38px', fontSize: '0.82rem' }}
              value={searchGenre}
              onChange={(e) => handleSearchGenreChange(e.target.value, location.pathname !== '/explore')}
              title="Select a genre to see popular book suggestions"
            >
              <option value="">All Genres</option>
              {SEARCH_GENRE_PREFERENCES.map((genre) => (
                <option key={genre} value={genre}>
                  {genre}
                </option>
              ))}
            </select>

            <button
              type="submit"
              aria-label="Search online catalog"
              className="btn-chamber-ghost flex-shrink-0 d-none d-sm-inline-flex px-2"
              style={{ height: '38px', fontSize: '0.82rem', whiteSpace: 'nowrap' }}
              title="Search internet catalog for any book or author"
            >
              <Globe size={15} style={{ color: 'var(--accent-gold)' }} />
              <span className="d-none d-xl-inline">Web</span>
            </button>

            {suggestionsOpen && location.pathname !== '/explore' && (
              <SearchBarSuggestions
                query={globalSearch}
                selectedGenre={searchGenre}
                onSelectGenre={(genre) => handleSearchGenreChange(genre, true)}
                onClose={() => setSuggestionsOpen(false)}
                onViewAll={() => navigateToExplore(globalSearch, searchGenre)}
              />
            )}
          </form>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            <button
              type="button"
              className="btn-gold"
              style={{ height: '38px' }}
              onClick={() => setAddModalOpen(true)}
            >
              <Plus size={16} />
              <span className="d-none d-sm-inline">Add Book</span>
            </button>

            <button
              type="button"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="btn-icon-square"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <div className="position-relative">
              <button
                type="button"
                aria-label="Open user profile menu"
                aria-expanded={profileMenuOpen}
                className="btn-icon-square font-display fw-semibold"
                style={{
                  color: 'var(--accent-gold)',
                  fontSize: '0.84rem',
                  borderColor: profileMenuOpen ? 'var(--accent-gold)' : undefined,
                }}
                onClick={() => setProfileMenuOpen((v) => !v)}
              >
                {initials || <User size={17} />}
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    onClick={() => setProfileMenuOpen(false)}
                    style={{ position: 'fixed', inset: 0, zIndex: 45 }}
                    aria-hidden="true"
                  />
                  <div
                    role="menu"
                    className="chamber-card p-2"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 'calc(100% + 8px)',
                      width: '248px',
                      zIndex: 50,
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    <div className="px-2 py-2" style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                      <div className="fw-semibold font-display" style={{ fontSize: '0.96rem' }}>
                        {profile.name}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        {profile.role} · {books.length} volumes
                      </div>
                      {profile.motto && (
                        <div
                          className="font-display mt-1"
                          style={{ fontSize: '0.74rem', fontStyle: 'italic', color: 'var(--accent-gold)' }}
                        >
                          {profile.motto}
                        </div>
                      )}
                    </div>
                    <div className="d-flex flex-column gap-1 pt-2">
                      <button
                        type="button"
                        role="menuitem"
                        className="btn-chamber-ghost border-0 justify-content-start w-100"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setPickerOpen(true);
                        }}
                      >
                        <Shuffle size={15} />
                        Random Book Picker
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="btn-chamber-ghost border-0 justify-content-start w-100"
                        onClick={handleExportJson}
                      >
                        <Download size={15} />
                        Export Library JSON
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="btn-chamber-ghost border-0 justify-content-start w-100"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          navigate('/settings');
                        }}
                      >
                        <Settings size={15} />
                        Settings
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="chamber-content">{children}</main>
      </div>

      <BookFormModal isOpen={addModalOpen} onClose={() => setAddModalOpen(false)} />
      <RandomPickerModal isOpen={pickerOpen} onClose={() => setPickerOpen(false)} />
    </div>
  );
}
