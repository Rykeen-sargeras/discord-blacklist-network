import { useMutation } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, CAPTCHA_PROVIDER, CAPTCHA_SITE_KEY } from '../api.js';
import { CaptchaWidget } from '../components/CaptchaWidget.js';
import { ErrorNotice } from '../components/State.js';

export function PublicAppealPage() {
  const [form, setForm] = useState({ userId: '', contact: '', explanation: '', agreedToTerms: false, captchaToken: '' });
  const setCaptchaToken = useCallback((captchaToken: string) => {
    setForm((current) => ({ ...current, captchaToken }));
  }, []);
  const mutation = useMutation({
    mutationFn: () => apiFetch<{ appeal: { id: string } }>('/api/appeals/public', {
      method: 'POST',
      body: JSON.stringify(form),
    }),
  });
  const captchaReady = CAPTCHA_PROVIDER === 'none' || Boolean(form.captchaToken);

  return (
    <div className="auth-page">
      <div className="auth-card wide">
        <div className="brand large"><span className="brand-mark">BL</span><span>Blacklist Appeal</span></div>
        {mutation.isSuccess ? (
          <>
            <h1>Appeal submitted</h1>
            <p>Your appeal reference is <code>{mutation.data.appeal.id}</code>. A moderator will review it.</p>
            <Link className="button full" to="/login">Return to dashboard login</Link>
          </>
        ) : (
          <>
            <h1>Submit an appeal</h1>
            <p>Provide enough detail for moderators to review the original case. False information may result in denial.</p>
            <label>Discord user ID
              <input value={form.userId} onChange={(event) => setForm({ ...form, userId: event.target.value.replace(/\D/g, '') })} />
            </label>
            <label>Contact information
              <input value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} placeholder="Discord username or email" />
            </label>
            <label>Appeal explanation
              <textarea rows={8} value={form.explanation} onChange={(event) => setForm({ ...form, explanation: event.target.value })} />
            </label>
            <CaptchaWidget provider={CAPTCHA_PROVIDER} siteKey={CAPTCHA_SITE_KEY} onToken={setCaptchaToken} />
            <label className="confirm">
              <input type="checkbox" checked={form.agreedToTerms} onChange={(event) => setForm({ ...form, agreedToTerms: event.target.checked })} />
              <span>I confirm this information is accurate.</span>
            </label>
            {mutation.error && <ErrorNotice error={mutation.error} />}
            <button
              className="button primary full"
              disabled={!form.agreedToTerms || !captchaReady || mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              Submit appeal
            </button>
            <Link className="muted-link" to="/login">Back to login</Link>
          </>
        )}
      </div>
    </div>
  );
}
