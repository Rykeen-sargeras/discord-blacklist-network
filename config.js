import type { EnforcementLogView, Paginated } from '@blacklist/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../api.js';
import { ErrorNotice, Loading } from '../components/State.js';

export function EnforcementPage() {
  const [userId, setUserId] = useState('');
  const [action, setAction] = useState('');
  const query = useQuery({
    queryKey: ['enforcement', userId, action],
    queryFn: () => {
      const params = new URLSearchParams();
      if (userId) params.set('userId', userId);
      if (action) params.set('action', action);
      return apiFetch<Paginated<EnforcementLogView>>(`/api/enforcement?${params.toString()}`);
    },
  });
  return <><header className="page-header"><div><h1>Enforcement log</h1><p>Every successful, failed, skipped, review, and dry-run decision.</p></div></header><section className="panel"><div className="filters"><input placeholder="Discord user ID" value={userId} onChange={(event) => setUserId(event.target.value)} /><select value={action} onChange={(event) => setAction(event.target.value)}><option value="">All actions</option><option>BAN_SUCCESS</option><option>BAN_FAILED</option><option>DRY_RUN</option><option>REVIEW_ONLY</option><option>PROTECTED_ROLE_REVIEW</option><option>MISSING_PERMISSION</option><option>SKIPPED_ROLE_HIERARCHY</option></select></div>{query.isLoading ? <Loading /> : query.error ? <ErrorNotice error={query.error} /> : <div className="table-wrap"><table><thead><tr><th>Time</th><th>User</th><th>Server</th><th>Case</th><th>Trigger</th><th>Action</th></tr></thead><tbody>{query.data!.items.map((item) => <tr key={item.id}><td>{new Date(item.createdAt).toLocaleString()}</td><td><code>{item.userId}</code></td><td>{item.guildName}</td><td>{item.caseId ?? '—'}</td><td>{item.trigger}</td><td><span className={`badge ${item.success ? 'success' : 'danger'}`}>{item.action}</span></td></tr>)}</tbody></table></div>}</section></>;
}
