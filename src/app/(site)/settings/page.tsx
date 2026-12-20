import type { Metadata } from 'next';
import Link from 'next/link';
import { AccountSettings } from '@/accounts/ui/account-settings';
import { ClearDeviceData } from './clear-device-data';
import { SettingsForm } from './settings-form';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>
      <SettingsForm />
      <AccountSettings />
      <ClearDeviceData />
      <p>
        <Link href="/placement" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          Take the placement test again
        </Link>
      </p>
      <p className="flex flex-wrap gap-x-6 text-fg-secondary">
        <Link href="/accessibility" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          Accessibility statement
        </Link>
        <Link href="/privacy" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          Privacy
        </Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          Terms of use
        </Link>
      </p>
    </div>
  );
}
