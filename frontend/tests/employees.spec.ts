import { expect, test } from '@playwright/test'

test('create, view, update, validate duplicates, and delete an employee', async ({ page, request }) => {
  const email = `browser-${Date.now()}-${test.info().project.name}@example.com`
  let employeeId: number | undefined
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /^Employees/ })).toBeVisible()
    await expect(page.getByText('Connected', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Add employee', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('First name').fill('Browser')
    await dialog.getByLabel('Last name').fill('Testerson')
    await dialog.getByLabel('Work email').fill(email)
    await dialog.getByLabel('Location', { exact: true }).fill('Remote')
    await dialog.getByLabel('Job title').fill('QA Engineer')
    await dialog.getByLabel('Department', { exact: true }).fill('Engineering')
    await dialog.getByLabel('Start date').fill('2026-01-15')
    await dialog.getByLabel('Annual salary (USD)').fill('88000.50')
    await dialog.getByRole('button', { name: 'Add employee', exact: true }).click()
    await expect(dialog).not.toBeVisible()

    await page.getByRole('textbox', { name: 'Search employees' }).fill(email)
    const employeeButton = page.getByRole('button', { name: `Browser Testerson ${email}` })
    await expect(employeeButton).toBeVisible()
    await page.reload()
    await page.getByRole('textbox', { name: 'Search employees' }).fill(email)
    await employeeButton.click()
    await expect(dialog.getByRole('heading', { name: 'Browser Testerson' })).toBeVisible()
    await expect(dialog.getByText('$88,000.50')).toBeVisible()
    employeeId = Number((await dialog.getByText(/^EMP-/).textContent())?.replace('EMP-', ''))
    await dialog.getByRole('button', { name: 'Edit employee', exact: true }).click()
    await dialog.getByLabel('Job title').fill('Senior QA Engineer')
    await dialog.getByRole('combobox', { name: 'Status', exact: true }).selectOption('On leave')
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(page.getByRole('cell', { name: 'Senior QA Engineer Engineering' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'On leave', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Edit Browser Testerson' }).click()
    const invalidEmail = 'not-an-email'
    await dialog.getByLabel('Work email').fill(invalidEmail)
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('Work email').fill(email)
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()

    const duplicate = await request.post('/api/employees', { data: {
      first_name: 'Duplicate', last_name: 'Test', email,
      location: 'Remote', job_title: 'Engineer', department: 'Engineering',
      start_date: '2026-01-15', salary: '100',
    } })
    expect(duplicate.status()).toBe(409)

    await page.getByRole('button', { name: 'Delete Browser Testerson' }).click()
    await dialog.getByRole('button', { name: 'Keep employee' }).click()
    await expect(employeeButton).toBeVisible()
    await page.getByRole('button', { name: 'Delete Browser Testerson' }).click()
    await dialog.getByRole('button', { name: 'Delete employee', exact: true }).click()
    await expect(dialog).not.toBeVisible()
    await expect(page.getByRole('heading', { name: 'No matching people' })).toBeVisible()
    expect((await request.get(`/api/employees/${employeeId}`)).status()).toBe(404)
    employeeId = undefined
    expect(errors).toEqual([])
  } finally {
    const records = await request.get('/api/employees', { params: { search: email } })
    if (records.ok()) {
      for (const employee of (await records.json()).items) {
        await request.delete(`/api/employees/${employee.id}`)
      }
    }
  }
})

test('filters, keyboard dismissal, export, and responsive layout', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  )).toBe(true)
  const image = page.locator('.workspace-photo img')
  if (await image.isVisible()) {
    await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }
  await page.getByRole('textbox', { name: 'Search employees' }).fill('no-such-employee-xyz')
  await expect(page.getByRole('heading', { name: 'No matching people' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'No matching people' })).not.toBeVisible()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  expect((await downloadEvent).suggestedFilename()).toMatch(/^employees-.*\.csv$/)
  await page.getByRole('button', { name: 'Add employee', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
})