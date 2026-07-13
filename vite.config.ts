import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { ErrorNotice } from '../components/State.js';

export function BlacklistAddPage() {
  const navigate = useNavigate();
  const preview = useQuery({ queryKey: ['blacklist-preview'], queryFn: () => apiFetch<{ participatingGuilds: number }>('/api/blacklist/preview') });
  const [form, setForm] = useState({ userId: '', reason: '', evidenceLink: '', evidenceNotes: '', internalNotes: '', expiresAt: '', confirmed: false });
  const mutation = useMutation({
    mutationFn: () => apiFetch<{ entry: { id: string } }>('/api/blacklist', {
      method: 'POST',
      body: JSON.stringify({ ...form, expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined }),
    }),
    onSuccess: (data) => navigate(`/blacklist/${data.entry.id}`),
  });
  return (
    <>
      <header className="page-header"><div><h1>Add blacklist entry</h1><p>This action checks every participating server immediately.</p></div></header>
      <section className="panel form-panel">
        <div className="alert warning">Current reach: <strong>{preview.data?.participatingGuilds ?? '…'} participating servers</strong>. New servers that enable enforcement will also honor active entries.</div>
        <div className="form-grid"><label>Discord user ID<input inputMode="numeric" value={form.userId} onChange={(event) => setForm({ ...form, userId: event.target.value.replace(/\D/g, '') })} placeholder="17–20 digit ID" /></label><label>Optional expiration<input type="datetime-local" value={form.expiresAt} onChange={(event) => setForm({ ...form, expiresAt: event.target.value })} /></label></div>
        <label>Reason<textarea rows={4} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} placeholder="Provide a specific moderation reason." /></label>
        <label>Evidence link<input type="url" value={form.evidenceLink} onChange={(event) => setForm({ ...form, evidenceLink: event.target.value })} placeholder="https://…" /></label>
        <label>Evidence notes<textarea rows={4} value={form.evidenceNotes} onChange={(event) => setForm({ ...form, evidenceNotes: event.target.value })} /></label>
        <label>Internal moderator notes<textarea rows={3} value={form.internalNotes} onChange={(event) => setForm({ ...form, internalNotes: event.target.value })} /></label>
        <label className="confirm"><input type="checkbox" checked={form.confirmed} onChange={(event) => setForm({ ...form, confirmed: event.target.checked })} /><span>I have verified the user ID and understand that participating servers may ban this user immediately.</span></label>
        {mutation.error && <ErrorNotice error={mutation.error} />}
        <button className="button danger" disabled={!form.confirmed || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'Creating and queueing…' : 'Create blacklist entry'}</button>
      </section>
    </>
  );
}
