'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import {
  CapWidgetField,
  type CapWidgetFieldHandle,
} from '@/components/cap/cap-widget-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/use-auth';
import {
  CONTACT_MESSAGE_CATEGORY_OPTIONS,
  type ContactMessageCategoryId,
} from '@/lib/contact/categories';
import { getProfileDisplayName } from '@/lib/profile/user-display';
import { cn } from '@/lib/utils';

type KontaktOssContextValue = {
  open: () => void;
  close: () => void;
};

const KontaktOssContext = createContext<KontaktOssContextValue | null>(null);

export function useKontaktOssModal() {
  const ctx = useContext(KontaktOssContext);
  if (!ctx) {
    throw new Error('useKontaktOssModal must be used within KontaktOssProvider');
  }
  return ctx;
}

type SubmitStatus = 'idle' | 'submitting' | 'success' | 'error';

export function KontaktOssProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? '/';
  const { user } = useAuth();
  const capRef = useRef<CapWidgetFieldHandle>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<ContactMessageCategoryId>('generelt');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [company, setCompany] = useState('');
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [error, setError] = useState('');

  const resetForm = useCallback(() => {
    setCategory('generelt');
    setSubject('');
    setMessage('');
    setCompany('');
    setStatus('idle');
    setError('');
    capRef.current?.reset();
  }, []);

  const openModal = useCallback(() => {
    if (user) {
      setEmail(user.email ?? '');
      setName(getProfileDisplayName(user) ?? '');
    } else {
      setName('');
      setEmail('');
    }
    setOpen(true);
  }, [user]);

  const value = useMemo(
    () => ({
      open: openModal,
      close: () => {
        setOpen(false);
        resetForm();
      },
    }),
    [openModal, resetForm],
  );

  const handleClose = () => {
    setOpen(false);
    resetForm();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status === 'submitting') return;

    setStatus('submitting');
    setError('');

    const capToken = await capRef.current?.solveForToken();
    if (!capToken) {
      setStatus('error');
      setError('Bekreft at du er et menneske før du sender meldingen.');
      return;
    }

    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        email,
        category,
        subject: subject.trim() || null,
        message,
        page_url: pathname,
        company,
        capToken,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setStatus('error');
      setError(data.error || 'Kunne ikke sende meldingen. Prøv igjen.');
      return;
    }

    setStatus('success');
    setSubject('');
    setMessage('');
    setCompany('');
    capRef.current?.reset();
  };

  const fieldClass =
    'min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-brand/40';

  return (
    <KontaktOssContext.Provider value={value}>
      {children}
      <Dialog
        open={open}
        onClose={handleClose}
        title="Kontakt oss"
        description="Send en melding til redaksjonen. Vi svarer så snart vi kan."
        size="md"
        footer={
          status === 'success' ? (
            <div className="flex justify-end">
              <Button type="button" className="min-h-11" onClick={handleClose}>
                Lukk
              </Button>
            </div>
          ) : (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={handleClose}
                disabled={status === 'submitting'}
              >
                Avbryt
              </Button>
              <Button
                type="submit"
                form="kontakt-oss-form"
                className="min-h-11"
                disabled={status === 'submitting'}
              >
                {status === 'submitting' ? 'Sender …' : 'Send melding'}
              </Button>
            </div>
          )
        }
      >
        {status === 'success' ? (
          <p className="text-center text-sm text-muted-foreground">
            Takk for meldingen. Vi har mottatt den og tar kontakt på e-post når vi kan.
          </p>
        ) : (
          <form id="kontakt-oss-form" className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-foreground">Navn</span>
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-foreground">E-post</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={fieldClass}
                />
              </label>
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-foreground">Kategori</span>
              <select
                name="category"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as ContactMessageCategoryId)
                }
                className={cn(fieldClass, 'cursor-pointer')}
              >
                {CONTACT_MESSAGE_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-foreground">Emne (valgfritt)</span>
              <input
                type="text"
                name="subject"
                maxLength={200}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                className={fieldClass}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-foreground">Melding</span>
              <textarea
                name="message"
                required
                minLength={10}
                maxLength={4000}
                rows={5}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                className={cn(fieldClass, 'min-h-[8rem] resize-y')}
              />
            </label>
            <label className="sr-only" aria-hidden>
              Bedrift
              <input
                type="text"
                name="company"
                tabIndex={-1}
                autoComplete="off"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              />
            </label>
            <CapWidgetField ref={capRef} action="contact" />
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        )}
      </Dialog>
    </KontaktOssContext.Provider>
  );
}