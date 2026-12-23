import React, { useEffect } from 'react';

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onClose, 4500);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const palette = {
    success: 'bg-[#ecfdf5] border-[#6ee7b7] text-[#065f46]',
    error: 'bg-[#fff1f2] border-[#fda4af] text-[#9f1239]',
    warning: 'bg-[#fffbeb] border-[#fcd34d] text-[#92400e]',
    info: 'bg-[#edfaf8] border-[#5eead4] text-[#115e59]',
  };

  const dotColor = {
    success: '#059669',
    error: '#e11d48',
    warning: '#d97706',
    info: '#0f766e',
  };

  return (
    <div className="fixed bottom-5 right-5 z-[100] max-w-md animate-fade-slide">
      <div
        className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-card text-sm font-medium ${
          palette[toast.type] || palette.info
        }`}
      >
        <span
          className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
          style={{ backgroundColor: dotColor[toast.type] || dotColor.info }}
        />
        <span className="flex-1 leading-snug">{toast.message}</span>
        <button
          onClick={onClose}
          className="text-current opacity-65 hover:opacity-100 font-bold leading-none px-1 text-base"
          aria-label="Dismiss notification"
        >
          ×
        </button>
      </div>
    </div>
  );
}
