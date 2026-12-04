import { AlertTriangle, Camera, CheckCircle2, QrCode } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiRequest, getStoredToken } from '../api/client';
import type { CheckInItem, GlobalRole } from '../types';
import { GlassSelect } from './GlassControls';
import { ThemedIllustration } from './ThemedMedia';

interface QrScannerViewProps {
  role: GlobalRole;
}

interface ActivePassSummary {
  id: string;
  passCode: string;
  ownerName: string;
  ticketTypeName: string;
  eventTitle: string;
  qrPayload: string;
  status: string;
  checkedInAt?: string;
}

interface VerifyResponse {
  status: string;
  message: string;
  eventTitle?: string;
  checkIn?: CheckInItem;
}

export function QrScannerView({ role }: QrScannerViewProps) {
  const isAuthorized = role === 'ORGANIZER' || role === 'COLLEGE_ADMIN' || role === 'PLATFORM_ADMIN';

  const [gateName, setGateName] = useState('Main Gate A');
  const [tokenInput, setTokenInput] = useState('');
  const [checkIns, setCheckIns] = useState<CheckInItem[]>([]);
  const [passes, setPasses] = useState<ActivePassSummary[]>([]);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadOverview = async () => {
    if (!isAuthorized) return;
    try {
      const data = await apiRequest<{ checkIns: CheckInItem[]; activePasses: ActivePassSummary[] }>(
        '/api/v1/check-in/overview',
      );
      setCheckIns(data.checkIns);
      setPasses(data.activePasses);
    } catch {
      // Ignore if role changed
    }
  };

  useEffect(() => {
    loadOverview();
  }, [isAuthorized]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const verifyPayload = async (payloadOrCode: { qrPayload?: string; passCode?: string }) => {
    setResult(null);
    try {
      const token = getStoredToken();
      const res = await fetch('/api/v1/check-in/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...payloadOrCode, gateName }),
      });
      const data = (await res.json()) as VerifyResponse;
      setResult(data);
      await loadOverview();
    } catch {
      setResult({ status: 'ERROR', message: 'Verification request failed.' });
    }
  };

  const toggleCamera = async () => {
    if (cameraActive) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraActive(false);
      return;
    }
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      const Win = window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
        };
      };
      if (Win.BarcodeDetector) {
        const detector = new Win.BarcodeDetector({ formats: ['qr_code'] });
        const scanTick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              setTokenInput(codes[0].rawValue);
              await verifyPayload({ qrPayload: codes[0].rawValue });
              return;
            }
          } catch {
            // Continue polling
          }
          if (streamRef.current) requestAnimationFrame(scanTick);
        };
        requestAnimationFrame(scanTick);
      }
    } catch {
      setCameraError('Camera access denied or unavailable. Use signed token verification below.');
    }
  };

  if (!isAuthorized) {
    return (
      <div className="rounded-3xl glass-surface p-10 text-center space-y-4">
        <ThemedIllustration variant="scanner" />
        <h2 className="font-display text-lg font-bold text-[#292323]">
          Authorized Gate Staff Only
        </h2>
        <p className="text-sm text-[#5E5252] max-w-md mx-auto">
          Switch to Organizer in the workspace selector (or sign in as Super Admin) to verify cryptographic QR gate passes and test duplicate-scan protection.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#292323]">
            QR Entry Verification Console
          </h1>
          <p className="text-sm text-[#5E5252] mt-0.5">
            Atomic single-use pass check-in with HMAC signature validation and duplicate scan rejection.
          </p>
        </div>

        <div className="w-48">
          <GlassSelect
            ariaLabel="Select entry gate"
            value={gateName}
            onChange={setGateName}
            options={[
              { value: 'Main Gate A', label: 'Main Gate A' },
              { value: 'Auditorium VIP', label: 'Auditorium VIP' },
              { value: 'Quadrangle Entry', label: 'Quadrangle Entry' },
            ]}
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Scanner & Token Verification */}
        <div className="lg:col-span-6 rounded-3xl glass-surface p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#292323]">
              Verify Signed VYBEPASS
            </h2>
            <button
              type="button"
              onClick={toggleCamera}
              className="glass-control inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#780D24] cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#B5122A]" />
              {cameraActive ? 'Stop Camera' : 'Open Camera'}
            </button>
          </div>

          {cameraActive && (
            <div className="relative rounded-2xl overflow-hidden bg-[#292323] aspect-video border border-[#B5122A]/40">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              <div className="pointer-events-none absolute inset-4">
                <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#FFF3E0] rounded-tl-md" />
                <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#FFF3E0] rounded-tr-md" />
                <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#FFF3E0] rounded-bl-md" />
                <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#FFF3E0] rounded-br-md" />
              </div>
            </div>
          )}

          {cameraError && (
            <p className="text-xs font-medium text-[#92400E] bg-[#D97706]/10 border border-[#D97706]/25 rounded-2xl p-3">
              {cameraError}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tokenInput.trim()) return;
              if (tokenInput.trim().startsWith('vp1.')) {
                verifyPayload({ qrPayload: tokenInput.trim() });
              } else {
                verifyPayload({ passCode: tokenInput.trim() });
              }
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-semibold text-[#5E5252]">
              Signed QR Payload (`vp1...`) or Pass Code (`VP-...`)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="vp1.pass-seed-9001... or VP-TESS-8421"
                className="flex-1 px-3.5 py-2.5 rounded-2xl glass-inset text-xs font-mono text-[#292323] focus:outline-none focus:ring-2 focus:ring-[#B5122A]/35"
              />
              <button
                type="submit"
                className="glass-cta px-4 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Verify Gate Entry
              </button>
            </div>
          </form>

          {result && (
            <div
              className={`rounded-2xl p-4 border flex items-start gap-3 ${
                result.status === 'VERIFIED'
                  ? 'bg-[#166534]/10 border-[#166534]/30 text-[#166534]'
                  : 'bg-[#B5122A]/10 border-[#B5122A]/30 text-[#780D24]'
              }`}
            >
              {result.status === 'VERIFIED' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-sm">{result.status.replace(/_/g, ' ')}</p>
                <p>{result.message}</p>
              </div>
            </div>
          )}
        </div>

        {/* Live Issued Passes Quick-Scan Panel */}
        <div className="lg:col-span-6 rounded-3xl glass-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#292323]">
              Active Passes on Ledger
            </h2>
            <span className="text-xs font-mono font-semibold text-[#B5122A]">
              {passes.length} passes
            </span>
          </div>
          <p className="text-xs text-[#5E5252]">
            Click any issued pass to scan its cryptographic token once, then click again to verify duplicate-scan rejection.
          </p>

          <div className="divide-y divide-[#B5122A]/10 max-h-72 overflow-y-auto">
            {passes.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-mono font-semibold text-[#292323]">
                    {p.passCode} · {p.status}
                  </p>
                  <p className="text-xs text-[#5E5252] truncate">
                    {p.ownerName} — {p.eventTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTokenInput(p.qrPayload);
                    verifyPayload({ qrPayload: p.qrPayload });
                  }}
                  className="glass-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#780D24] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#B5122A]" />
                  Scan Now
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Entry Verification Log */}
      <section className="rounded-3xl glass-surface overflow-x-auto">
        <div className="p-5 border-b border-[#B5122A]/12 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#292323]">
            Verified Check-In History
          </h2>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#B5122A]">
            {checkIns.length} entries recorded
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
              <th className="py-3 px-4 font-semibold">Pass Code</th>
              <th className="py-3 px-4 font-semibold">Attendee</th>
              <th className="py-3 px-4 font-semibold">Tier</th>
              <th className="py-3 px-4 font-semibold">Gate</th>
              <th className="py-3 px-4 font-semibold">Verified By</th>
              <th className="py-3 px-4 font-semibold text-right">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#B5122A]/10">
            {checkIns.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#5E5252]">
                  No gate check-ins recorded yet.
                </td>
              </tr>
            ) : (
              checkIns.map((c) => (
                <tr key={c.id} className="hover:bg-[#FFF3E0]/55 transition-colors">
                  <td className="py-3 px-4 font-mono font-medium text-[#292323]">{c.passCode}</td>
                  <td className="py-3 px-4 text-[#292323] font-semibold">{c.attendeeName}</td>
                  <td className="py-3 px-4 text-[#5E5252]">{c.ticketTypeName}</td>
                  <td className="py-3 px-4 font-semibold text-[#B5122A]">{c.gateName}</td>
                  <td className="py-3 px-4 text-[#5E5252]">{c.scannedByName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5E5252]">
                    {new Date(c.scannedAt).toLocaleTimeString('en-IN')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
