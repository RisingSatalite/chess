import { expect, test } from '@playwright/test';

test('Agon starts with 91 cells and supports a legal inward move', async ({ page }) => {
  await page.goto('http://127.0.0.1:3000/agon');

  const board = page.getByRole('group', { name: '91-cell hexagonal board' });
  await expect(board.getByRole('button')).toHaveCount(91);
  await expect(board.getByRole('button', { name: /Red queen at ring 5/ })).toHaveCount(1);
  await expect(board.getByRole('button', { name: /Blue queen at ring 5/ })).toHaveCount(1);

  await board.getByRole('button', { name: /Red guard at ring 5/ }).first().click();
  const legalMoves = board.getByRole('button', { name: /ring 4.*legal move/ });
  await expect(legalMoves).not.toHaveCount(0);
  await legalMoves.first().click();

  await expect(page.getByText('Blue to play')).toBeVisible();
  await expect(page.locator('.agon-move-list li')).toHaveCount(1);

  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText('Red to play')).toBeVisible();
  await expect(page.getByText('The first move is yours.')).toBeVisible();
});
