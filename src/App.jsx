import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { LibraryProvider } from './context/LibraryContext';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import LibraryPage from './pages/LibraryPage';
import BookshelfPage from './pages/BookshelfPage';
import BookDetailPage from './pages/BookDetailPage';
import JournalPage from './pages/JournalPage';
import StatisticsPage from './pages/StatisticsPage';
import GoalsPage from './pages/GoalsPage';
import SettingsPage from './pages/SettingsPage';
import ExplorePage from './pages/ExplorePage';
import ReaderPage from './pages/ReaderPage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <LibraryProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/read/:id" element={<ReaderPage />} />
              <Route
                path="*"
                element={
                  <Layout>
                    <Routes>
                      <Route path="/" element={<DashboardPage />} />
                      <Route
                        path="/library"
                        element={<LibraryPage pageTitle="My Library" />}
                      />
                      <Route path="/bookshelf" element={<BookshelfPage />} />
                      <Route path="/explore" element={<ExplorePage />} />
                      <Route
                        path="/currently-reading"
                        element={
                          <LibraryPage
                            fixedStatus="Currently Reading"
                            pageTitle="Currently Reading"
                            pageSubtitle="Volumes currently open on your reading desk"
                          />
                        }
                      />
                      <Route
                        path="/want-to-read"
                        element={
                          <LibraryPage
                            fixedStatus="Want to Read"
                            pageTitle="Want to Read"
                            pageSubtitle="Queued editions awaiting their first chapter"
                          />
                        }
                      />
                      <Route
                        path="/completed"
                        element={
                          <LibraryPage
                            fixedStatus="Completed"
                            pageTitle="Completed Volumes"
                            pageSubtitle="Finished books preserved in your archive"
                          />
                        }
                      />
                      <Route path="/books/:id" element={<BookDetailPage />} />
                      <Route path="/journal" element={<JournalPage />} />
                      <Route path="/statistics" element={<StatisticsPage />} />
                      <Route path="/goals" element={<GoalsPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                    </Routes>
                  </Layout>
                }
              />
            </Routes>
          </BrowserRouter>
        </LibraryProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
