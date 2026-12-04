import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeGraphicProps {
  value: string;
  size?: number;
}

export function QrCodeGraphic({ value, size = 192 }: QrCodeGraphicProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      width: size,
      color: {
        dark: '#3B0B17',
        light: '#FFFDF9',
      },
      errorCorrectionLevel: 'M',
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (!svgMarkup) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-2xl bg-[#FFFDF9] border border-[#B5122A]/20 animate-pulse flex items-center justify-center text-xs text-[#292323] font-mono"
      >
        Minting QR
      </div>
    );
  }

  return (
    <div
      className="bg-[#FFFDF9] p-3 rounded-2xl inline-flex items-center justify-center border border-white/95 shadow-[0_10px_24px_-8px_rgba(120,13,36,0.18),inset_0_1px_0_rgba(255,255,255,0.98)]"
      style={{ width: size + 24, height: size + 24 }}
      aria-label="Scannable VYBEPASS QR Code"
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
