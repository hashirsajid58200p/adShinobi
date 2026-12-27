import { useEffect, useState } from 'react';

interface SlidingNumberProps {
  value: number;
  className?: string;
  testId?: string;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/**
 * Odometer-style rolling digit counter inspired by Animate UI SlidingNumber & React Bits Counter.
 * Respects prefers-reduced-motion automatically via CSS.
 */
export function SlidingNumber({ value, className, testId }: SlidingNumberProps) {
  const safeValue = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  const [rendered, setRendered] = useState(safeValue);

  useEffect(() => {
    setRendered(safeValue);
  }, [safeValue]);

  const chars = String(rendered).split('');

  return (
    <span
      className={className ? `t-sliding-number ${className}` : 't-sliding-number'}
      data-testid={testId}
      aria-label={String(rendered)}
    >
      <span className="visually-hidden">{rendered}</span>
      {chars.map((char, idx) => {
        const digit = Number(char);
        if (Number.isNaN(digit)) {
          return (
            <span key={`sep-${idx}`} aria-hidden="true">
              {char}
            </span>
          );
        }
        return (
          <span key={`d-${chars.length - idx}`} className="t-digit-slot" aria-hidden="true">
            <span
              className="t-digit-rail"
              style={{ transform: `translateY(-${digit * 10}%)` }}
            >
              {DIGITS.map((d) => (
                <span key={d} className="t-digit-cell">
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
