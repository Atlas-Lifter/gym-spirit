import React, { useState } from 'react';

// 빈 화면 그림 (public/ui, GPT 로 그림). 그림을 못 불러오면 아이콘 동그라미로
export const EmptyArt = ({ src, icon: Icon, dark = false, size = 'w-28 h-28' }) => {
  const [bad, setBad] = useState(false);
  if (bad || !src) {
    return (
      <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${dark ? 'bg-neutral-900 border border-emerald-500/20' : 'bg-white shadow-sm border border-neutral-100'}`}>
        {Icon && <Icon className={`w-8 h-8 ${dark ? 'text-emerald-400' : 'text-neutral-300'}`} />}
      </div>
    );
  }
  return <img src={src} alt="" aria-hidden="true" draggable={false} onError={() => setBad(true)} className={`${size} object-contain mx-auto mb-3 select-none`} />;
};
