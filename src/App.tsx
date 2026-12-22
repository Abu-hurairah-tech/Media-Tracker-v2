import { useState } from "react";
import { Route, Routes } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { NotificationBell } from "./components/NotificationBell";
import { ProfileSettingsModal } from "./components/ProfileSettingsModal";
import { BackToTopButton } from "./components/ui/BackToTopButton";
import { ThemeProvider } from "./components/ui/ThemeContext";
import { ToastProvider } from "./components/ui/ToastContext";
import { AuthProvider } from "./context/AuthContext";
import { MigrationModal } from "./features/migration/MigrationModal";
import { ActivityFeed } from "./features/social/ActivityFeed";
import { TasteMatchPanel } from "./features/social/TasteMatchPanel";
import { AuthPage } from "./pages/AuthPage";
import { FriendsPage } from "./pages/FriendsPage";
import { HomeDiscoverPage } from "./pages/HomeDiscoverPage";
import { ListDetailPage } from "./pages/ListDetailPage";
import { ListsPage } from "./pages/ListsPage";
import { MediaDetailPage } from "./pages/MediaDetailPage";
import { PersonDetailPage } from "./pages/PersonDetailPage";
import { ProfilePage } from "./pages/ProfilePage";
import { WatchPickerPage } from "./pages/WatchPickerPage";

function AppShell() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [migrationOpen, setMigrationOpen] = useState(false);

  return (
    <div>
      <Navbar
        onOpenMigration={() => setMigrationOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        notificationSlot={<NotificationBell />}
      />

      <Routes>
        <Route
          path="/"
          element={
            <HomeDiscoverPage
              onOpenMigration={() => setMigrationOpen(true)}
              friendsFeedSlot={<ActivityFeed />}
            />
          }
        />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/media/:mediaType/:externalId" element={<MediaDetailPage />} />
        <Route path="/person/:personId" element={<PersonDetailPage />} />
        <Route
          path="/vault"
          element={<ProfilePage onOpenSettings={() => setSettingsOpen(true)} />}
        />
        <Route
          path="/u/:username"
          element={
            <ProfilePage
              onOpenSettings={() => setSettingsOpen(true)}
              tasteMatchSlot={({ viewer, target, viewerLibrary, targetLibrary }) => (
                <TasteMatchPanel
                  viewer={viewer}
                  target={target}
                  viewerLibrary={viewerLibrary}
                  targetLibrary={targetLibrary}
                />
              )}
            />
          }
        />
        <Route path="/friends" element={<FriendsPage />} />
        <Route path="/lists" element={<ListsPage />} />
        <Route path="/lists/:listId" element={<ListDetailPage />} />
        <Route path="/picker" element={<WatchPickerPage />} />
        <Route
          path="*"
          element={
            <HomeDiscoverPage
              onOpenMigration={() => setMigrationOpen(true)}
              friendsFeedSlot={<ActivityFeed />}
            />
          }
        />
      </Routes>

      <ProfileSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <MigrationModal open={migrationOpen} onClose={() => setMigrationOpen(false)} />
      <BackToTopButton />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
