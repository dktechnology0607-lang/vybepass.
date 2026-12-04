import { Copy, KeyRound, Lock, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { apiRequest, setStoredToken } from '../api/client';
import type { UserView } from '../types';
import { QrCodeGraphic } from './QrCodeGraphic';

interface SuperAdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: UserView) => void;
}

interface SuperAdminStatusResponse {
  authorizedEmail: string;
  requiresFirstRunSetup: boolean;
  mfaEnforced: boolean;
}

export function SuperAdminLoginModal({ open, onClose, onSuccess }: SuperAdminLoginModalProps) {
  const [step, setStep] = useState<'loading' | 'claim' | 'claim_qr' | 'credentials' | 'mfa'>('loading');
  const [authorizedEmail, setAuthorizedEmail] = useState('apextechnicalsolutionz@gmail.com');
  const [email, setEmail] = useState('apextechnicalsolutionz@gmail.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [otpauthUri, setOtpauthUri] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setErrorMsg(null);
    setPassword('');
    setConfirmPassword('');
    setMfaCode('');
    setChallengeId('');
    setStep('loading');

    apiRequest<SuperAdminStatusResponse>('/api/v1/auth/super-admin/status')
      .then((res) => {
        if (!active) return;
        setAuthorizedEmail(res.authorizedEmail);
        setEmail(res.authorizedEmail);
        setStep(res.requiresFirstRunSetup ? 'claim' : 'credentials');
      })
      .catch(() => {
        if (active) setStep('credentials');
      });

    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 10) {
      setErrorMsg('Owner password must be at least 10 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{ ok: boolean; totpSecret: string; otpauthUri: string }>(
        '/api/v1/auth/super-admin/claim',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        },
      );
      setTotpSecret(res.totpSecret);
      setOtpauthUri(res.otpauthUri);
      setStep('claim_qr');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to claim Super Admin credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await apiRequest<{
        mfaRequired: boolean;
        challengeId: string;
        maskedEmail: string;
      }>('/api/v1/auth/super-admin/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setChallengeId(res.challengeId);
      setMaskedEmail(res.maskedEmail);
      setPassword('');
      setStep('mfa');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.toLowerCase().includes('setup is required')) {
        setStep('claim');
      }
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: UserView }>(
        '/api/v1/auth/super-admin/mfa/verify',
        {
          method: 'POST',
          body: JSON.stringify({ challengeId, code: mfaCode.trim() }),
        },
      );
      setStoredToken(res.token);
      onSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid MFA code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292323]/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="super-admin-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-3xl glass-dropdown overflow-hidden my-auto max-h-[92dvh] flex flex-col"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#B5122A]/12 flex items-center justify-between gap-3 bg-[#FFFDF9]/85">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#C91833] to-[#780D24] text-[#FFF3E0] flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 id="super-admin-modal-title" className="font-display text-base font-bold text-[#292323] truncate">
                Super Admin Security Portal
              </h2>
              <p className="text-[11px] text-[#5E5252] truncate">
                Exclusive Owner MFA Access
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Super Admin login dialog"
            className="min-w-[44px] min-h-[44px] rounded-2xl glass-control text-[#292323] hover:text-[#B5122A] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <div className="rounded-2xl glass-inset p-3.5 flex items-start gap-2.5 text-xs text-[#5E5252]">
            <ShieldAlert className="w-4 h-4 text-[#B5122A] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#292323]">Restricted Platform Control</p>
              <p className="text-[11px] mt-0.5">
                Access is strictly enforced for <span className="font-mono text-[#780D24]">{authorizedEmail}</span> with multi-factor verification.
              </p>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-[#780D24] bg-[#B5122A]/10 border border-[#B5122A]/25 rounded-2xl p-3">
              {errorMsg}
            </p>
          )}

          {step === 'loading' && (
            <div className="py-10 text-center text-xs text-[#5E5252]">Checking security state...</div>
          )}

          {step === 'claim' && (
            <form onSubmit={handleClaimSubmit} className="space-y-3.5">
              <p className="text-xs text-[#5E5252]">
                First-time owner setup: create your Super Admin password and generate your Authenticator TOTP key. This locks permanently once claimed.
              </p>
              <div>
                <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
                  Authorized Owner Email
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
                  Create Super Admin Password (min 10 chars)
                </label>
                <input
                  required
                  type="password"
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter strong owner password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
                  Confirm Password
                </label>
                <input
                  required
                  type="password"
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full glass-cta min-h-[44px] py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Enrolling MFA Key...' : 'Claim Owner Access & Generate MFA'}
              </button>
            </form>
          )}

          {step === 'claim_qr' && (
            <div className="space-y-4 text-center">
              <p className="text-xs font-semibold text-[#166534] bg-[#166534]/10 border border-[#166534]/20 rounded-2xl p-3">
                Owner credentials enrolled. Scan this QR code in Google Authenticator / Authy or save your key before signing in.
              </p>
              <div className="flex justify-center">
                <QrCodeGraphic value={otpauthUri} size={168} />
              </div>
              <div className="rounded-2xl glass-inset p-3 text-left flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#5E5252]">TOTP Secret Key</p>
                  <p className="font-mono text-xs font-bold text-[#292323] truncate">{totpSecret}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(totpSecret).catch(() => undefined);
                    setCopiedSecret(true);
                    window.setTimeout(() => setCopiedSecret(false), 1800);
                  }}
                  className="glass-control px-3 py-1.5 rounded-xl text-[11px] font-semibold text-[#780D24] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {copiedSecret ? 'Copied' : 'Copy'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmPassword('');
                  setStep('credentials');
                }}
                className="w-full glass-cta min-h-[44px] py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
              >
                Proceed to Super Admin Sign-In
              </button>
            </div>
          )}

          {step === 'credentials' && (
            <form onSubmit={handleCredentialsSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
                  Super Admin Email
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-[#B5122A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter Super Admin password"
                    className="w-full min-h-[44px] pl-9 pr-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full glass-cta min-h-[44px] py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Verifying Credentials...' : 'Verify Password & Request MFA'}
              </button>
            </form>
          )}

          {step === 'mfa' && (
            <form onSubmit={handleMfaSubmit} className="space-y-3.5">
              <div className="rounded-2xl glass-control-selected p-3.5 text-xs space-y-1">
                <p className="font-semibold text-[#292323] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#B5122A]" />
                  Multi-Factor Challenge Issued
                </p>
                <p className="text-[11px] text-[#5E5252]">
                  Enter the 6-digit code from your Authenticator app or the single-use verification challenge issued for {maskedEmail || authorizedEmail}.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
                  6-Digit MFA Verification Code
                </label>
                <input
                  required
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl glass-inset text-center font-mono text-lg tracking-[0.35em] font-bold text-[#292323]"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setStep('credentials');
                  }}
                  className="glass-control min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-[#5E5252] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy || mfaCode.length !== 6}
                  className="flex-1 glass-cta min-h-[44px] py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Authenticating...' : 'Unlock Super Admin Console'}
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
