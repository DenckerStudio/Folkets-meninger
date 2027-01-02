'use client';

import { useId } from 'react';
import { Select } from '@/components/ui/select';
import { useAppPreferences } from '@/components/theme-provider';
import { isThemeMode } from '@/lib/preferences/app-preferences';

/** Same persisted appearance preference as Min profil, also available for guests. */
export function FrontpageThemeChooser() {
  const id = useId();
  const [preferences, setPreferences] = useAppPreferences();

  return (
    <div className="flex shrink-0 items-center gap-2">
      <label htmlFor={id} className="text-sm font-medium text-muted-foreground">
        Tema
      </label>
      <Select
        id={id}
        wrapperClassName="w-28"
        className="border-ring/75 focus-visible:ring-2 focus-visible:ring-ring dark:bg-background"
        value={preferences.theme}
        onChange={(event) => {
          const theme = event.currentTarget.value;
          if (isThemeMode(theme)) setPreferences((previous) => ({ ...previous, theme }));
        }}
      >
        <option value="light">Lys</option>
        <option value="dark">Mørk</option>
        <option value="system">System</option>
      </Select>
    </div>
  );
}
