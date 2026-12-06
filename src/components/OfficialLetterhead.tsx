import React from 'react';
import type {LetterheadConfig} from '../types/schedule';
import {SHAFA_LOGO_DATA_URL} from '../data/shafaLogo';

interface OfficialLetterheadProps {
  letterhead: LetterheadConfig;
  subtitle?: string;
}

export const DefaultMedicalEmblem: React.FC<{className?: string}> = ({className = 'w-12 h-12'}) => (
  <img
    src={SHAFA_LOGO_DATA_URL}
    alt="لوگوی بیمارستان شفا"
    className={`object-contain ${className}`}
  />
);

export const OfficialLetterhead: React.FC<OfficialLetterheadProps> = ({
  letterhead,
  subtitle,
}) => {
  const logoSrc = letterhead.logoDataUrl || SHAFA_LOGO_DATA_URL;

  return (
    <header className="bg-white text-black select-none">
      {/* Top Banner Row: Right Hospital Logo + Vertical Divider + Bold Department Heading */}
      <div className="flex items-center gap-3 pb-1.5">
        <div className="shrink-0 flex flex-col items-center justify-center pl-3 border-l-[1.5px] border-black min-w-[78px]">
          <img
            src={logoSrc}
            alt={`لوگوی ${letterhead.hospitalName || 'بیمارستان'}`}
            referrerPolicy="no-referrer"
            className="h-11 w-11 object-contain"
          />
          {letterhead.hospitalName && (
            <div className="mt-1 text-[9.5px] font-extrabold text-black leading-none whitespace-nowrap">
              {letterhead.hospitalName}
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center px-2">
          {letterhead.universityName && (
            <div className="text-[11px] font-semibold text-neutral-700 mb-0.5">
              {letterhead.universityName}
            </div>
          )}
          <h1 className="text-[20px] sm:text-[25px] font-black tracking-tight text-black leading-tight">
            {letterhead.departmentName}
          </h1>
        </div>
      </div>

      {/* Signature Thick Black Horizontal Bar with Centered 6 Left-Pointing Chevrons */}
      <div className="flex items-center gap-1.5 my-1" aria-hidden="true">
        <div className="flex-1 h-[9px] bg-black" />
        <svg
          viewBox="0 0 84 14"
          className="h-[11px] w-[72px] shrink-0 text-black"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {[6, 19, 32, 45, 58, 71].map((x) => (
            <path
              key={x}
              d={`M${x + 6} 1.5L${x} 7L${x + 6} 12.5`}
              stroke="currentColor"
              strokeWidth="3.1"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          ))}
        </svg>
        <div className="flex-1 h-[9px] bg-black" />
      </div>

      {subtitle && (
        <div className="mt-2 mb-2.5 text-center text-[17px] font-black text-black">
          {subtitle}
        </div>
      )}
    </header>
  );
};

interface OfficialFooterProps {
  letterhead: LetterheadConfig;
  notes?: string;
}

export const OfficialFooter: React.FC<OfficialFooterProps> = ({letterhead, notes}) => {
  const hasCenter = Boolean(
    letterhead.signatures.centerTitle.trim() || letterhead.signatures.centerName.trim()
  );

  return (
    <footer className="mt-4 space-y-3 text-black">
      {notes && (
        <div className="border border-black/70 bg-neutral-50 px-3 py-1.5 text-[10.5px] leading-5 text-black">
          {notes}
        </div>
      )}

      <div
        className={`grid gap-8 pt-2 px-6 text-center text-[11.5px] text-black ${
          hasCenter ? 'grid-cols-3' : 'grid-cols-2 max-w-[680px] mx-auto'
        }`}
      >
        <div className="space-y-1">
          <div className="font-bold">{letterhead.signatures.rightTitle}</div>
          {letterhead.signatures.rightName && (
            <div className="text-[11px] font-medium text-neutral-800 pt-1">
              {letterhead.signatures.rightName}
            </div>
          )}
        </div>

        {hasCenter && (
          <div className="space-y-1">
            <div className="font-bold">{letterhead.signatures.centerTitle}</div>
            {letterhead.signatures.centerName && (
              <div className="text-[11px] font-medium text-neutral-800 pt-1">
                {letterhead.signatures.centerName}
              </div>
            )}
          </div>
        )}

        <div className="space-y-1">
          <div className="font-bold">{letterhead.signatures.leftTitle}</div>
          {letterhead.signatures.leftName && (
            <div className="text-[11px] font-medium text-neutral-800 pt-1">
              {letterhead.signatures.leftName}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
