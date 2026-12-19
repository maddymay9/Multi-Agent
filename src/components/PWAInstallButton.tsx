import React, { useState } from 'react';
import { Download, RefreshCw, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall, usePWAUpdate } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="ติดตั้ง Agent Studio เป็นแอปลงหน้าจอมือถือ, iPad หรือคอมพิวเตอร์"
        className={
          compact
            ? 'inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/12 px-2 py-1.5 min-h-[34px] text-xs font-medium text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap'
            : 'flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/12 px-2.5 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-colors whitespace-nowrap'
        }
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{compact ? 'ติดตั้งแอป' : 'ติดตั้งเป็นแอป (PWA)'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="วิธีติดตั้งแอปลงหน้าจอ"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0F172A] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  ติดตั้ง Agent Studio ลงหน้าจอเครื่อง (PWA)
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  เปิดใช้งานเต็มจอแบบแอป Native ได้ทั้ง iPhone, iPad, Android และคอมพิวเตอร์
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="ปิด"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-3.5 text-xs text-slate-200 space-y-2 leading-relaxed">
                <div className="font-semibold text-sky-300">วิธีติดตั้งบน iPhone / iPad (Safari):</div>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>เปิดลิงก์เว็บนี้ด้วยเบราว์เซอร์ <strong>Safari</strong> (หากเปิดอยู่ในกรอบ Preview ให้เปิดลิงก์เว็บตรงก่อน)</li>
                  <li>แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบล่างหรือมุมบน</li>
                  <li>เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></li>
                  <li>กด <strong>เพิ่ม (Add)</strong> เพื่อใช้งานเต็มจอได้เลย</li>
                </ol>
              </div>
            ) : (
              <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-3.5 text-xs text-slate-200 space-y-2 leading-relaxed">
                <div className="font-semibold text-sky-300">วิธีติดตั้งบน Android / คอมพิวเตอร์ (Chrome / Edge):</div>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>หากใช้งานผ่านลิงก์เว็บจริง (เช่น Vercel) เบราว์เซอร์จะขึ้นปุ่มติดตั้งทันทีเมื่อกดปุ่มนี้</li>
                  <li>บน <strong>Android Chrome</strong>: แตะเมนู <strong>⋮</strong> มุมขวาบน → <strong>ติดตั้งแอป / เพิ่มลงในหน้าจอหลัก</strong></li>
                  <li>บน <strong>Desktop Chrome / Edge</strong>: คลิกไอคอน <strong>Install App</strong> ทางขวาของแถบ URL</li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-lg bg-sky-500 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/95 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-xl">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>โหมดออฟไลน์ — อ่านแชทและแก้ไขไฟล์ในเครื่องได้ตามปกติ</span>
    </div>
  );
};

export const PWAUpdateToast: React.FC = () => {
  const { hasUpdate, applyUpdate, dismissUpdate } = usePWAUpdate();
  if (!hasUpdate) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-4 right-3 left-3 sm:left-auto sm:right-4 z-50 flex items-center justify-between gap-3 rounded-xl border border-sky-500/45 bg-[#0F172A]/95 px-3.5 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <RefreshCw className="h-4 w-4 text-sky-400 shrink-0" />
        <div className="min-w-0">
          <div className="font-semibold text-sky-200">มีเวอร์ชันใหม่พร้อมใช้งานแล้ว</div>
          <div className="text-[11px] text-slate-400 truncate">
            กดอัปเดตเพื่อใช้ฟีเจอร์ล่าสุด (ข้อมูลแชทและไฟล์ไม่หาย)
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={applyUpdate}
          className="rounded-md bg-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
        >
          อัปเดตเลย
        </button>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label="ปิดการแจ้งเตือนอัปเดต"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
