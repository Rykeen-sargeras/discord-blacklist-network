import type { Capability, SessionUser } from '@blacklist/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api.js';

export function Layout({ user }: { user: SessionUser }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: () => apiFetch<void>('/api/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      navigate('/login');
    },
  });
  const can = (capability: Capability) => user.capabilities.includes(capability);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">BL</span><span>Blacklist Network</span></div>
        <nav>
          <NavLink to="/">Overview</NavLink>
          <NavLink to="/guilds">Servers</NavLink>
          {can('blacklist:read') && <NavLink to="/blacklist">Blacklist</NavLink>}
          {can('enforcement:read') && <NavLink to="/enforcement">Enforcement</NavLink>}
          {can('appeals:read') && <NavLink to="/appeals">Appeals</NavLink>}
          {can('moderators:read') && <NavLink to="/moderators">Moderators</NavLink>}
          {can('audit:read') && <NavLink to="/audit">Audit log</NavLink>}
        </nav>
        <div className="profile">
          {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <div className="avatar-fallback">{user.username[0]?.toUpperCase()}</div>}
          <div><strong>{user.globalName ?? user.username}</strong><small>{user.role ?? 'Server administrator'}</small></div>
          <button className="link-button" onClick={() => logout.mutate()} disabled={logout.isPending}>Log out</button>
        </div>
      </aside>
      <main className="content"><Outlet context={{ user }} /></main>
    </div>
  );
}
