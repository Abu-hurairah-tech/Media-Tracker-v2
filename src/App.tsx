import { useState } from "react";
import { Route, Routes } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { ProfileSettingsModal } from "./components/ProfileSettingsModal";
import { MigrationModal } from "./features/migration/MigrationModal";
import { AuthPage } from "./pages/AuthPage";
import { HomeDiscoverPage } from "./pages/HomeDiscoverPage";
import { ListDetailPage } from "./pages/ListDetailPage";
import { ListsPage } from "./pages/ListsPage";
import { MediaDetailPage } from "./pages/MediaDetailPage";
import { PersonDetailPage } from "./pages/PersonDetailPage";
import { ProfilePage } from "./pages/ProfilePage";

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [migrationOpen, setMigrationOpen] = useState(false);

  return (
    <div>
      <Navbar
        onOpenMigration={() => setMigrationOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <Routes>
        <Route
          path="/"
          element={
            <HomeDiscoverPage onOpenMigration={() => setMigrationOpen(true)} />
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
          element={<ProfilePage onOpenSettings={() => setSettingsOpen(true)} />}
        />
        <Route path="/lists" element={<ListsPage />} />
        <Route path="/lists/:listId" element={<ListDetailPage />} />
        <Route
          path="*"
          element={
            <HomeDiscoverPage onOpenMigration={() => setMigrationOpen(true)} />
          }
        />
      </Routes>

      <ProfileSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <MigrationModal open={migrationOpen} onClose={() => setMigrationOpen(false)} />
    </div>
  );
}
