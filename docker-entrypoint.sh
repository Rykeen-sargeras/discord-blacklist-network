import type { SessionUser } from '@blacklist/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { ErrorNotice, Loading } from '../components/State.js';

interface Moderator { discordId: string; username: string | null; role: string; suspended: boolean; lastLoginAt: string | null; }

export function ModeratorsPage() {
  const { user } = useOutletContext<{ user: SessionUser }>();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['moderators'], queryFn: () => apiFetch<{ items: Moderator[] }>('/api/moderators') });
  const [discordId, setDiscordId] = useState('');
  const [role, setRole] = useState('BLACKLIST_MODERATOR');
  const add = useMutation({ mutationFn: () => apiFetch('/api/moderators', { method: 'POST', body: JSON.stringify({ discordId, role }) }), onSuccess: async () => { setDiscordId(''); await queryClient.invalidateQueries({ queryKey: ['moderators'] }); } });
  const suspend = useMutation({ mutationFn: ({ id, suspended }: { id: string; suspended: boolean }) => apiFetch(`/api/moderators/${id}/suspension`, { method: 'PATCH', body: JSON.stringify({ suspended }) }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['moderators'] }) });
  const remove = useMutation({ mutationFn: (id: string) => apiFetch(`/api/moderators/${id}`, { method: 'DELETE' }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['moderators'] }) });
  return <><header className="page-header"><div><h1>Moderators</h1><p>Global dashboard access and activity controls.</p></div></header>{user.isBotOwner && <section className="panel form-panel"><h2>Add or update moderator</h2><div className="inline-form"><input value={discordId} onChange={(event) => setDiscordId(event.target.value.replace(/\D/g, ''))} placeholder="Discord user ID" /><select value={role} onChange={(event) => setRole(event.target.value)}><option value="GLOBAL_ADMIN">Global administrator</option><option value="BLACKLIST_MODERATOR">Blacklist moderator</option><option value="SERVER_ADMIN">Server administrator</option><option value="READ_ONLY_AUDITOR">Read-only auditor</option></select><button className="button primary" onClick={() => add.mutate()} disabled={discordId.length < 17}>Save moderator</button></div>{add.error && <ErrorNotice error={add.error} />}</section>}<section className="panel">{query.isLoading ? <Loading /> : query.error ? <ErrorNotice error={query.error} /> : <div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last login</th><th /></tr></thead><tbody>{query.data!.items.map((moderator) => <tr key={moderator.discordId}><td><strong>{moderator.username ?? 'Unknown'}</strong><br /><code>{moderator.discordId}</code></td><td>{moderator.role}</td><td><span className={`badge ${moderator.suspended ? 'danger' : 'success'}`}>{moderator.suspended ? 'Suspended' : 'Active'}</span></td><td>{moderator.lastLoginAt ? new Date(moderator.lastLoginAt).toLocaleString() : 'Never'}</td><td>{user.isBotOwner && moderator.role !== 'OWNER' && <div className="actions"><button className="button small" onClick={() => suspend.mutate({ id: moderator.discordId, suspended: !moderator.suspended })}>{moderator.suspended ? 'Restore' : 'Suspend'}</button><button className="button small danger" onClick={() => remove.mutate(moderator.discordId)}>Remove</button></div>}</td></tr>)}</tbody></table></div>}</section></>;
}
