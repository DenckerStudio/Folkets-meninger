'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type StemmePlusAmountPickerProps = {
  title: string;
  description: string;
  quickAmounts: readonly number[];
  defaultAmount: number;
  minNok: number;
  maxNok: number;
  submitLabel: string;
  disabled?: boolean;
  busy?: boolean;
  onSubmit: (amountNok: number) => void | Promise<void>;
  className?: string;
};

export function StemmePlusAmountPicker({
  title,
  description,
  quickAmounts,
  defaultAmount,
  minNok,
  maxNok,
  submitLabel,
  disabled,
  busy,
  onSubmit,
  className,
}: StemmePlusAmountPickerProps) {
  const inputId = useId();
  const [selected, setSelected] = useState<number | 'custom'>(defaultAmount);
  const [custom, setCustom] = useState(String(defaultAmount));

  const resolvedAmount =
    selected === 'custom' ? Number.parseInt(custom.trim(), 10) : selected;

  return (
    <section
      className={cn('rounded-xl border border-border bg-muted/20 p-4', className)}
      aria-labelledby={inputId}
    >
      <h3 id={inputId} className="text-sm font-semibold text-foreground">
        {title}
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {quickAmounts.map((amount) => (
          <Button
            key={amount}
            type="button"
            variant={selected === amount ? 'default' : 'outline'}
            className="min-h-11"
            disabled={disabled || busy}
            onClick={() => {
              setSelected(amount);
              setCustom(String(amount));
            }}
          >
            {amount} kr
          </Button>
        ))}
        <Button
          type="button"
          variant={selected === 'custom' ? 'default' : 'outline'}
          className="min-h-11"
          disabled={disabled || busy}
          onClick={() => setSelected('custom')}
        >
          Eget beløp
        </Button>
      </div>

      {selected === 'custom' ? (
        <div className="mt-3">
          <label htmlFor={`${inputId}-amount`} className="sr-only">
            Beløp i kroner
          </label>
          <Input
            id={`${inputId}-amount`}
            type="number"
            inputMode="numeric"
            min={minNok}
            max={maxNok}
            step={1}
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            className="min-h-11"
            disabled={disabled || busy}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Heltall mellom {minNok.toLocaleString('nb-NO')} og {maxNok.toLocaleString('nb-NO')} kr.
          </p>
        </div>
      ) : null}

      <Button
        type="button"
        className="mt-4 min-h-11 w-full sm:w-auto"
        disabled={disabled || busy || !Number.isFinite(resolvedAmount)}
        onClick={() => void onSubmit(resolvedAmount)}
      >
        {submitLabel}
      </Button>
    </section>
  );
}