'use client';

import React from 'react';
import { parseLocalizedNumber, toBanglaDigits, toEnglishDigits } from '@/utils/format';

interface NumberInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  placeholder?: string;
  required?: boolean;
  allowNegative?: boolean;
  className?: string;
  id?: string;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onChange,
  min,
  max,
  placeholder,
  required,
  allowNegative = false,
  className = 'input-field',
  id,
}) => {
  const display = value === 0 && placeholder ? '' : toBanglaDigits(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = toEnglishDigits(e.target.value);
    if (raw.trim() === '' || (allowNegative && raw.trim() === '-')) {
      onChange(0);
      return;
    }
    let parsed = parseLocalizedNumber(raw);
    if (!allowNegative && parsed < 0) parsed = Math.abs(parsed);
    if (typeof min === 'number' && parsed < min) parsed = min;
    if (typeof max === 'number' && parsed > max) parsed = max;
    onChange(parsed);
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowNegative ? 'text' : 'numeric'}
      value={display}
      onChange={handleChange}
      placeholder={placeholder}
      required={required}
      className={className}
    />
  );
};
