import { useState } from 'react';
import { Download, Moon, Sun, Check } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useLibrary } from '../context/LibraryContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { profile, updateProfile, books, journalEntries, goals } = useLibrary();
  const { showToast } = useToast();

  const [name, setName] = useState(profile.name || '');
  const [role, setRole] = useState(profile.role || '');
  const [motto, setMotto] = useState(profile.motto || '');

  function handleSaveProfile(e) {
    e.preventDefault();
    updateProfile({
      name: name.trim() || 'Reader',
      role: role.trim() || 'Archivist',
      motto: motto.trim(),
    });
    showToast('Reader profile updated.');
  }

  function handleExportArchive() {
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
    link.download = `the-ink-chamber-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported full library archive as JSON.');
  }

  return (
    <div className="d-flex flex-column gap-4" style={{ maxWidth: '860px' }}>
      <div>
        <div className="chamber-kicker mb-1">Sanctuary Preferences</div>
        <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
          Settings
        </h2>
        <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
          Personalize your reading environment, appearance, and archival backups.
        </p>
      </div>

      {/* Theme Appearance */}
      <section className="chamber-card">
        <h3 className="h5 font-display mb-1">Appearance</h3>
        <p className="mb-3" style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          Choose between Dark Academia study tones or warm archival daylight paper.
        </p>
        <div className="d-flex flex-wrap gap-3">
          <button
            type="button"
            className={theme === 'dark' ? 'btn-gold' : 'btn-chamber-ghost'}
            onClick={() => setTheme('dark')}
          >
            <Moon size={15} />
            Dark Academia
            {theme === 'dark' && <Check size={14} />}
          </button>
          <button
            type="button"
            className={theme === 'light' ? 'btn-gold' : 'btn-chamber-ghost'}
            onClick={() => setTheme('light')}
          >
            <Sun size={15} />
            Archival Daylight
            {theme === 'light' && <Check size={14} />}
          </button>
        </div>
      </section>

      {/* Curator Profile */}
      <section className="chamber-card">
        <h3 className="h5 font-display mb-3">Reader Profile</h3>
        <form onSubmit={handleSaveProfile} className="row g-3">
          <div className="col-md-6">
            <label htmlFor="settings-name" className="chamber-label">Display Name</label>
            <input
              id="settings-name"
              type="text"
              className="form-control chamber-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="col-md-6">
            <label htmlFor="settings-role" className="chamber-label">Library Role / Title</label>
            <input
              id="settings-role"
              type="text"
              className="form-control chamber-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
          </div>
          <div className="col-12">
            <label htmlFor="settings-motto" className="chamber-label">Personal Ex-Libris Motto</label>
            <input
              id="settings-motto"
              type="text"
              className="form-control chamber-input"
              value={motto}
              onChange={(e) => setMotto(e.target.value)}
            />
          </div>
          <div className="col-12 d-flex justify-content-end">
            <button type="submit" className="btn-gold">Save Profile</button>
          </div>
        </form>
      </section>

      {/* Backup & Archive */}
      <section className="chamber-card">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h3 className="h5 font-display mb-1">Library Archive & Backup</h3>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <span className="font-mono-tabular">{books.length}</span> volumes ·{' '}
              <span className="font-mono-tabular">{journalEntries.length}</span> journal entries ·{' '}
              <span className="font-mono-tabular">{goals.length}</span> annual goals
            </div>
          </div>
          <button type="button" className="btn-chamber-ghost" onClick={handleExportArchive}>
            <Download size={15} />
            Export JSON Backup
          </button>
        </div>
      </section>
    </div>
  );
}
