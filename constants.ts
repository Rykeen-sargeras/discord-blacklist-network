import type { SessionUser } from '@blacklist/shared';
import { useQuery } from '@tanstack/react-query';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ApiError, apiFetch } from './api.js';
import { Layout } from './components/Layout.js';
import { ErrorNotice, Loading } from './components/State.js';
import { AppealsPage } from './pages/AppealsPage.js';
import { AuditPage } from './pages/AuditPage.js';
import { BlacklistAddPage } from './pages/BlacklistAddPage.js';
import { BlacklistDetailPage } from './pages/BlacklistDetailPage.js';
import { BlacklistPage } from './pages/BlacklistPage.js';
import { EnforcementPage } from './pages/EnforcementPage.js';
import { GuildPage } from './pages/GuildPage.js';
import { GuildsPage } from './pages/GuildsPage.js';
import { HomePage } from './pages/HomePage.js';
import { LoginPage } from './pages/LoginPage.js';
import { ModeratorsPage } from './pages/ModeratorsPage.js';
import { PublicAppealPage } from './pages/PublicAppealPage.js';

function ProtectedLayout() {
  const query = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<{ user: SessionUser }>('/api/auth/me'),
    retry: false,
  });
  if (query.isLoading) return <Loading label="Opening dashboard…" />;
  if (query.error instanceof ApiError && query.error.status === 401) return <Navigate to="/login" replace />;
  if (query.error) return <div className="standalone"><ErrorNotice error={query.error} /></div>;
  return <Layout user={query.data!.user} />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/appeal" element={<PublicAppealPage />} />
      <Route element={<ProtectedLayout />}>
        <Route index element={<HomePage />} />
        <Route path="guilds" element={<GuildsPage />} />
        <Route path="guilds/:guildId" element={<GuildPage />} />
        <Route path="blacklist" element={<BlacklistPage />} />
        <Route path="blacklist/new" element={<BlacklistAddPage />} />
        <Route path="blacklist/:entryId" element={<BlacklistDetailPage />} />
        <Route path="enforcement" element={<EnforcementPage />} />
        <Route path="appeals" element={<AppealsPage />} />
        <Route path="moderators" element={<ModeratorsPage />} />
        <Route path="audit" element={<AuditPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
