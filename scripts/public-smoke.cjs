const assert = require('node:assert/strict')
const { chromium } = require('playwright')

async function run() {
  const browser = await chromium.launch()
  try {
    for (const width of [360, 390, 430, 768, 1366, 1920]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } })
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      await page.goto('http://127.0.0.1:3417/')
      const button = name => page.getByRole('button',{name,exact:true})
      const fits = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.getByLabel('Email ou pseudo de compte',{exact:true}).waitFor()
      await fits()
      await button('Afficher').click()
      assert.equal(await page.getByLabel('Mot de passe',{exact:true}).getAttribute('type'),'text')
      await button('S’inscrire').click()
      await page.getByLabel('Confirmer le mot de passe').waitFor()
      await fits()
      await button('Retour à la connexion').click()
      await button('Mot de passe oublié ?').click()
      await button('Envoyer le lien').waitFor()
      await fits()
      if (width === 390 || width === 1366) {
        for (const route of ['/dashboard','/members','/messages','/rp/scene']) {
          await page.goto('http://127.0.0.1:3417'+route)
          await page.waitForURL('**/auth',{timeout:15000})
          await button('Se connecter').waitFor()
        }
      }
      assert.deepEqual(errors,[])
      await page.close()
      console.log('OK',width)
    }
  } finally { await browser.close() }
}
run().catch(error=>{console.error(error);process.exitCode=1})
