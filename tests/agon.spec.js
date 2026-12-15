import { expect, test } from '@playwright/test';

const moveBlueGuardAroundRim = async (board) => {
  await board.getByRole('button', { name: /Blue guard at ring 5/ }).first().click();
  await board.getByRole('button', { name: /ring 5.*legal move/ }).first().click();
};

const advanceRedPieceToRingOne = async (board, pieceName) => {
  for (let ring = 5; ring > 1; ring -= 1) {
    await board.getByRole('button', { name: new RegExp(`Red ${pieceName} at ring ${ring}`) }).first().click();
    await board.getByRole('button', { name: new RegExp(`ring ${ring - 1}.*legal move`) }).first().click();
    await moveBlueGuardAroundRim(board);
  }
  await board.getByRole('button', { name: new RegExp(`Red ${pieceName} at ring 1`) }).first().click();
};

test('Agon starts with 91 cells and supports a legal inward move', async ({ page }) => {
  await page.goto('http://localhost:3000/agon');

  const board = page.getByRole('group', { name: '91-cell hexagonal board' });
  await expect(board.getByRole('button')).toHaveCount(91);
  await expect(board.getByRole('button', { name: /Red queen at ring 5/ })).toHaveCount(1);
  await expect(board.getByRole('button', { name: /Blue queen at ring 5/ })).toHaveCount(1);

  await board.getByRole('button', { name: /Red guard at ring 5/ }).first().click();
  const legalMoves = board.getByRole('button', { name: /ring 4.*legal move/ });
  await expect(legalMoves).not.toHaveCount(0);
  await legalMoves.first().click();

  await expect(page.locator('.turn-bar strong')).toHaveText('Blue to play');
  await expect(page.locator('.agon-move-list li')).toHaveCount(1);

  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText('Red to play')).toBeVisible();
  await expect(page.getByText('The first move is yours.')).toBeVisible();
});

test('only queens can enter the throne', async ({ page }) => {
  await page.goto('http://localhost:3000/agon');
  const board = page.getByRole('group', { name: '91-cell hexagonal board' });

  await advanceRedPieceToRingOne(board, 'guard');
  await expect(board.getByRole('button', { name: /Red guard at ring 1/ })).toHaveCount(1);
  await expect(board.getByRole('button', { name: /Throne ring 0.*legal move/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'New game' }).click();
  await advanceRedPieceToRingOne(board, 'queen');
  await expect(board.getByRole('button', { name: /Throne ring 0.*legal move/ })).toHaveCount(1);
  await board.getByRole('button', { name: /Throne ring 0.*legal move/ }).click();
  await expect(board.getByRole('button', { name: /Red queen at ring 0/ })).toHaveCount(1);
});
