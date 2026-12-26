import React from 'react';
import { parseClozeSegments } from '../lib/cloze';

interface ClozeTextProps {
  text: string;
  revealed: boolean;
}

export const ClozeText: React.FC<ClozeTextProps> = ({ text, revealed }) => {
  const segments = parseClozeSegments(text);

  return (
    <span>
      {segments.map((seg, index) => {
        if (seg.kind === 'text') {
          return <React.Fragment key={index}>{seg.content}</React.Fragment>;
        }
        if (!revealed) {
          return (
            <span
              key={index}
              className="mx-1 inline-flex items-center rounded border border-[#0F172A] bg-[#F9FAFB] px-2.5 py-0.5 text-sm font-medium text-[#0F172A] align-baseline"
            >
              {seg.hint ? `提示：${seg.hint}` : '……'}
            </span>
          );
        }
        return (
          <span
            key={index}
            className="mx-1 inline-flex items-center rounded border border-[#16A34A]/30 bg-[#16A34A]/10 px-2 py-0.5 font-semibold text-[#16A34A] align-baseline"
          >
            {seg.content}
          </span>
        );
      })}
    </span>
  );
};
