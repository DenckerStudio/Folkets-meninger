import { test, expect } from '@playwright/test';

test.describe('Varselinnboks', () => {
  test('public route requires login and guest bell remains a login link', async ({ page, request }) => {
    const response = await request.get('/dashboard/varsler', { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(response.status());
    expect(response.headers().location).toContain('/auth/login');
    expect(decodeURIComponent(response.headers().location)).toContain('/dashboard/varsler');
    await page.goto('/dashboard/saker');
    await expect(page.getByRole('link', { name: 'Varsler', exact: true })).toHaveAttribute('href', /\/auth\/login/);
  });

  test('desktop popup: scope, retry, successful read, local archive and focus', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/notifications-e2e');
    const bell = page.getByTestId('notification-fixture-bell').getByRole('button', { name: /Varsler/ });
    await expect(bell).toHaveAccessibleName('Varsler, 2 uleste');
    await page.getByRole('button', { name: 'Feil neste lasting' }).click();
    await bell.click();
    const dialog = page.getByRole('dialog', { name: 'Varsler' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('alert')).toContainText('Kunne ikke laste varsler');
    await dialog.getByRole('button', { name: 'Prøv igjen' }).click();
    await expect(dialog.getByTestId('notification-row')).toHaveCount(3);
    await expect(dialog.getByRole('link', { name: 'Åpne alle varsler' })).toHaveAttribute('href', '/dashboard/varsler');
    await dialog.getByRole('button', { name: 'Uleste', exact: true }).click();
    await expect(dialog.getByTestId('notification-row')).toHaveCount(2);
    await dialog.getByLabel('Filtrer varselkategori').selectOption('categories');
    await expect(dialog.getByTestId('notification-row')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(bell).toBeFocused();

    await page.getByRole('button', { name: 'Feil neste oppdatering' }).click();
    await bell.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Alle', exact: true }).click();
    await dialog.getByLabel('Filtrer varselkategori').selectOption('all');
    const row = dialog.getByTestId('notification-row').filter({ hasText: 'Ny lovsak i et hjertema' });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: /^Merk som lest:/ }).click();
    await expect(dialog.getByRole('alert')).toContainText('Kunne ikke oppdatere varsler');
    await expect(row.getByText('Ulest', { exact: true })).toBeVisible();
    await row.getByRole('button', { name: /^Merk som lest:/ }).click();
    await expect(row.getByText('Ulest', { exact: true })).toHaveCount(0);
    await expect(bell).toHaveAccessibleName('Varsler, 1 ulest');
    await row.getByRole('button', { name: /^Skjul på denne enheten:/ }).click();
    await expect(row).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Skjult' }).click();
    await expect(dialog.getByText('Skjulte varsler lagres bare i denne nettleseren.', { exact: false })).toBeVisible();
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: /^Vis i innboks på denne enheten:/ }).click();
    await expect(dialog.getByText('Ingen skjulte varsler')).toBeVisible();
    await dialog.getByRole('button', { name: 'Merk alle som lest' }).click();
    await dialog.getByRole('button', { name: 'Uleste', exact: true }).click();
    await expect(dialog.getByText('Ingen uleste i dette utvalget')).toBeVisible();
    await dialog.getByRole('button', { name: 'Lukk varsler' }).click();
    await expect(dialog).not.toBeVisible();
    await expect(bell).toBeFocused();
  });

  test('mobile drawer: no overflow, focus stays inside, explicit close', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/notifications-e2e');
    const bell = page.getByTestId('notification-fixture-bell').getByRole('button', { name: /Varsler/ });
    await bell.click();
    const dialog = page.getByRole('dialog', { name: 'Varsler' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('notification-row')).toHaveCount(3);
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth + 2)).toBeTruthy();
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBeTruthy();
    }
    await dialog.getByRole('button', { name: 'Lukk varsler' }).click();
    await expect(dialog).not.toBeVisible();
    await expect(bell).toBeFocused();
  });

  test('full list uses the same data view and no fake unread mutation', async ({ page }) => {
    await page.goto('/notifications-e2e?surface=page');
    await expect(page.getByRole('heading', { name: 'Varsler', level: 1 })).toBeVisible();
    await expect(page.getByTestId('notification-row')).toHaveCount(3);
    await expect(page.getByText('Viser inntil 200 nyeste varsler.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Merk som ulest/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Innstillinger' }).click();
    await expect(page.getByText('Syntetiske innstillinger')).toBeVisible();
  });
});
