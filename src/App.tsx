import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ActivityPage } from './components/ActivityPage';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { CardDetailModal } from './components/CardDetailModal';
import { CardPackOpener } from './components/CardPackOpener';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { LegalModal } from './components/LegalModal';
import { Navbar } from './components/Navbar';
import { PackPrizesPage } from './components/PackPrizesPage';
import { PacksPage } from './components/PacksPage';
import { ProfilePage } from './components/ProfilePage';
import { WarehousePage } from './components/WarehousePage';
import { StoreProvider, useStore } from './context/StoreContext';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFCF7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl cre-outline cre-shadow p-8 text-center space-y-4">
            <h1 className="text-3xl text-[#141418]">Something Went Wrong</h1>
            <p className="text-sm text-[#141418]/75">
              Please reload the page to restore your CRE CARD workspace.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm cursor-pointer"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const {
    activeView,
    openingTarget,
    closePackAnimation,
    setSelectedPrizeDetail,
    toastMessage,
  } = useStore();

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#EBF7FF] via-[#FFFCF7] to-[#F3EEFF] text-[#141418]">
      <Navbar />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'home' && <HomePage />}
            {activeView === 'packs' && <PacksPage />}
            {activeView === 'pack-prizes' && <PackPrizesPage />}
            {activeView === 'warehouse' && <WarehousePage />}
            {activeView === 'activity' && <ActivityPage />}
            {activeView === 'profile' && <ProfilePage />}
            {activeView === 'admin' && <AdminDashboard />}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />

      {/* Dedicated 7-Stage Card Pack Opening Overlay */}
      {openingTarget && (
        <CardPackOpener
          pack={openingTarget.pack}
          prize={openingTarget.prize}
          onClose={closePackAnimation}
          onViewPrizeDetails={(prize) => setSelectedPrizeDetail(prize)}
        />
      )}

      <CardDetailModal />
      <AuthModal />
      <LegalModal />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-5 py-3 rounded-2xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow text-sm max-w-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </AppErrorBoundary>
  );
}
