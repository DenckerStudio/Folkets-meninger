'use client';

/**
 * Animated Input — 21st.dev (@educalvolpz/animated-input)
 * @see https://21st.dev/@educalvolpz/components/animated-input
 * @license MIT — SmoothUI (see search-input/LICENSE in 21st archive)
 */
import { cn } from '@/lib/utils';
import { Search } from 'lucide-react';
import { type ComponentPropsWithRef, useId, useState } from 'react';

export type ResearchSearchFieldProps = Omit<
  ComponentPropsWithRef<'input'>,
  'onChange' | 'value' | 'defaultValue' | 'children'
> & {
  defaultValue?: string;
  inputClassName?: string;
  label: string;
  onChange?: (value: string) => void;
  value?: string;
  showSearchIcon?: boolean;
};

export function ResearchSearchField({
  value,
  defaultValue = '',
  onChange,
  label,
  placeholder,
  className,
  inputClassName,
  id,
  type = 'search',
  showSearchIcon = true,
  ...inputProps
}: ResearchSearchFieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  const [uncontrolled, setUncontrolled] = useState(defaultValue);

  return (
    <div className={cn('relative flex w-full items-center', className)}>
      <input
        {...inputProps}
        className={cn(
          'peer min-h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground shadow-xs outline-none placeholder:text-transparent focus:placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-destructive md:text-sm',
          showSearchIcon && 'ps-10',
          inputClassName,
        )}
        id={fieldId}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setUncontrolled(next);
          onChange?.(next);
        }}
        placeholder={placeholder || ' '}
        type={type}
        value={value ?? uncontrolled}
      />
      {showSearchIcon ? (
        <Search
          aria-hidden
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground peer-focus:text-foreground peer-disabled:opacity-60"
        />
      ) : null}
      <label
        className={cn(
          'pointer-events-none absolute top-0 max-w-[calc(100%-1.5rem)] origin-left -translate-y-1/2 truncate rounded-sm bg-background px-1 text-xs text-muted-foreground transition-[translate,scale,color] duration-200 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:scale-100 peer-focus:top-0 peer-focus:-translate-y-1/2 peer-focus:scale-100 peer-focus:text-brand peer-disabled:bg-muted motion-reduce:transition-none',
          showSearchIcon ? 'start-9 max-w-[calc(100%-3rem)]' : 'start-2',
        )}
        htmlFor={fieldId}
      >
        {label}
      </label>
    </div>
  );
}