import { test, expect, type Page } from '@playwright/test'
test('anonymous devices join a protected room, race, reset and reconnect', async ({
  browser,
  page: host,
  baseURL,
}, info) => {
  test.setTimeout(90000)
  const log = (p: Page) => {
    p.on('pageerror', console.error)
    p.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text())
    })
  }
  log(host)
  await host.goto('/setup')
  await host.getByText('Online Mode').click()
  await host.getByLabel('Room password').fill('party')
  for (let i = 0; i < 3; i++) await host.getByText('Continue', { exact: true }).click()
  await host.getByText('Open host studio').click()
  await expect(host.getByText('Start match')).toBeVisible({ timeout: 16000 })
  const code = new URL(host.url()).searchParams.get('room')!
  expect(code).toMatch(/^[A-Z2-9]{6}$/)
  const devices: Page[] = []
  async function enter(name: string, team: string) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
    log(p)
    devices.push(p)
    await p.goto(baseURL + '/join?room=' + code)
    await p.getByLabel('Room password').fill('party')
    await p.getByRole('button', { name: 'Join room' }).click()
    await p.getByLabel('Your name').fill(name)
    await p.getByRole('button', { name: team }).click()
    await p.getByText('Enter game').click()
    await expect(p.getByText(name + ' ·')).toBeVisible()
    return p
  }
  const a = await enter('Rose', 'Blue Comets'),
    b = await enter('Alex', 'Pink Rockets')
  const viewer = await enter('Chris', 'Watch')
  await expect(viewer.locator('.buzzer')).toHaveCount(0)
  const tv = await browser.newPage()
  devices.push(tv)
  await tv.goto(baseURL + '/join?room=' + code)
  await tv.getByLabel('Room password').fill('party')
  await tv.getByRole('button', { name: 'Join room' }).click()
  await tv.getByRole('button', { name: 'TV', exact: true }).click()
  await tv.getByText('Open display').click()
  await expect(tv.locator('.tv-intro')).toBeVisible()
  const opened = host.context().waitForEvent('page')
  await host.getByText('Launch TV Display').click()
  const otherTV = await opened
  await expect(otherTV.locator('.tv-intro')).toBeVisible()
  await expect(host.getByText('2 TV connected')).toBeVisible()
  await host.getByRole('button', { name: new RegExp(code) }).click()
  await host.getByText('Lock room', { exact: true }).click()
  await host.getByLabel('Close', { exact: true }).click()
  await host.getByText('Start match').click()
  await host.getByText('Start face-off').click()
  for (const p of [a, b]) await expect(p.locator('.buzzer')).toBeEnabled()
  await a.screenshot({ path: info.outputPath('player.png') })
  await Promise.allSettled([
    a.locator('.buzzer').click({ timeout: 1200 }),
    b.locator('.buzzer').click({ timeout: 1200 }),
  ])
  await expect(host.getByText(/buzzed first!/)).toBeVisible()
  await expect(a.locator('.buzzer')).toBeDisabled()
  await expect(b.locator('.buzzer')).toBeDisabled()
  await host.getByRole('button', { name: 'Reset' }).click()
  await expect(a.locator('.buzzer')).toBeEnabled()
  await a.reload()
  await a.locator('.buzzer').click()
  await expect(a.getByText('You buzzed first!')).toBeVisible()
  await host.getByText(/Accept · Blue/).click()
  const answer = await host.locator('.answer strong').first().innerText()
  for (const screen of [tv, otherTV, viewer, a, b])
    await expect(screen.getByText(answer, { exact: true })).toHaveCount(0)
  await host.keyboard.press('1')
  for (const screen of [tv, otherTV, viewer])
    await expect(screen.getByText(answer, { exact: true })).toBeVisible()
  await expect(host.getByText('Pass', { exact: true })).toBeVisible()
  await host.reload()
  await expect(host.getByText('Pass', { exact: true })).toBeVisible()
  await host.getByRole('button', { name: new RegExp(code) }).click()
  host.on('dialog', (d) => d.accept())
  await host
    .getByText(/Rose · Blue/)
    .getByText('Remove')
    .click()
  await expect(a.getByText(/Room access ended/)).toBeVisible()
  await host.getByText('Delete room').click()
  await expect(host.getByText('Start New Game')).toBeVisible()
  for (const p of devices) await p.close()
})
