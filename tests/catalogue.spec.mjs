// Tests du Catalogue et du Configurateur dans un navigateur : filtres, sélection du modèle, configuration portée
// par l'adresse, zone aria-live, chargement de pdfmake au clic seulement, PDF produits, absence de débordement.
import fs from 'node:fs'
import { test, expect } from '@playwright/test'

const CONFIG = '/configurateur/?m=v740bu-2&p=r7&r=2x16&s=1t&w=w7&c=c5&o=kd'

test.describe('Catalogue', () => {
    test('filtres et recherche : compteur et liste', async ({ page }) => {
        await page.goto('/catalogue/')
        const compteur = page.locator('[data-compteur]')
        const visibles = page.locator('.modeles li:visible')
        await expect(compteur).toHaveText('11 modèles')
        await page.getByRole('button', { name: 'AMD', exact: true }).click()
        await expect(page.getByRole('button', { name: 'AMD', exact: true })).toHaveAttribute('aria-pressed', 'true')
        await expect(compteur).toHaveText('4 modèles')
        await page.getByRole('button', { name: '14 pouces' }).click()
        await expect(compteur).toHaveText('1 modèle')
        await expect(visibles).toHaveCount(1)
        await expect(visibles.first()).toContainText('MSB V740BU-2')
        // Au clavier : « Toutes » (taille) par Tab et Espace
        await page.getByRole('button', { name: 'Toutes' }).first().focus()
        await page.keyboard.press('Space')
        await expect(compteur).toHaveText('4 modèles')
        await page.getByRole('button', { name: 'Toutes' }).nth(1).click()
        await page.getByLabel('Référence').fill('v75')
        await expect(compteur).toHaveText('1 modèle')
        await page.getByLabel('Référence').fill('zzz')
        await expect(compteur).toHaveText('Aucun modèle')
        await page.getByLabel('Référence').fill('')
    })

    test('fiche d\'un modèle : sélection, sections et lien vers le configurateur', async ({ page }) => {
        await page.goto('/catalogue/v740bu-2/')
        const actif = page.locator('.modeles a[aria-current="page"]')
        await expect(actif).toHaveCount(1)
        await expect(actif).toHaveAttribute('href', '/catalogue/v740bu-2/')
        await expect(page.locator('h2.nom-modele')).toHaveText('MSB V740BU-2')
        await expect(page.locator('table.fiche')).toHaveCount(10)
        await expect(page.locator('table.fiche thead').first()).toHaveText(/Caractéristique\s*Valeur/)
        await expect(page.locator('tbody th', { hasText: 'Stockage' }).first()).toHaveText(/^Stockage Au choix$/)
        await expect(page.locator('h3.fiche-titre').first()).toHaveText('1. Identification du matériel')
        await expect(page.locator('tbody .etiquette-choix')).toHaveCount(5)
        await expect(page.locator('tbody .etiquette-option')).toHaveCount(4)
        await page.getByRole('link', { name: 'Configurer ce modèle' }).click()
        await expect(page).toHaveURL(/\/configurateur\/\?m=v740bu-2&p=r5&r=2x8&s=512&w=w6e&c=c2$/)
    })

    test('en-tête de la fiche : carrousel des photos, informations clés', async ({ page }) => {
        await page.goto('/catalogue/v740bu-2/')
        await expect(page.locator('.infos-modele')).toHaveText('Ordinateur portable 14\u00A0pouces · AMD Ryzen')
        await expect(page.locator('.apercu li')).toHaveText(['Écran FHD+', '60\u00A0Wh', '1,30\u00A0kg'])
        const carrousel = page.getByRole('region', { name: 'Photos du MSB V740BU-2' })
        await expect(carrousel.locator('.diapo img')).toHaveCount(3)
        const troisieme = carrousel.getByRole('button', { name: /^Photo 3 sur 3/ })
        await troisieme.click()
        await expect(troisieme).toHaveAttribute('aria-current', 'true')
        await carrousel.getByRole('link', { name: 'Agrandir la photo' }).click()
        const visionneuse = page.locator('[data-visionneuse]')
        await expect(visionneuse).toBeVisible()
        await expect(visionneuse.locator('img')).toHaveAttribute('alt', 'MSB V740BU-2 ouvert, clavier vu de dessus')
        await page.keyboard.press('Escape')
        await expect(visionneuse).toBeHidden()
    })

    test('modèle à venir : exclu des moteurs de recherche, modèle complet indexé', async ({ page }) => {
        await page.goto('/catalogue/l240ju1/')
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
        await page.goto('/catalogue/v740bu-2/')
        await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
    })

    test('modèle à venir : message, sans bouton PDF', async ({ page }) => {
        await page.goto('/catalogue/l240ju1/')
        await expect(page.locator('.a-venir')).toContainText('en préparation')
        await expect(page.locator('[data-pdf-generale]')).toHaveCount(0)
    })

    test('fiche générale PDF : pdfmake chargé au clic seulement', async ({ page }) => {
        const requetes = []
        page.on('request', (r) => requetes.push(r.url()))
        await page.goto('/catalogue/v740bu-2/')
        await page.waitForLoadState('networkidle')
        expect(requetes.filter((u) => /pdfmake|fiche-pdf|\/pdf\//.test(u))).toEqual([])
        const telechargement = page.waitForEvent('download')
        await page.getByRole('button', { name: 'Télécharger la fiche générale (PDF)' }).click()
        const fichier = await telechargement
        expect(fichier.suggestedFilename()).toMatch(/^\d{8}_MSB_Clevo_V740BU-2_TEC_GEN\.pdf$/)
        expect(fs.readFileSync(await fichier.path()).subarray(0, 5).toString()).toBe('%PDF-')
        expect(requetes.some((u) => /pdfmake/.test(u))).toBe(true)
        await expect(page.locator('[data-etat-pdf]')).toContainText('Fiche téléchargée')
    })
})

test.describe('Configurateur', () => {
    test('configuration lue dans l\'adresse, modifiée, rechargée telle quelle', async ({ page }) => {
        await page.goto(CONFIG)
        await expect(page.getByLabel('Processeur')).toHaveValue('r7')
        await expect(page.getByLabel('Mémoire vive')).toHaveValue('2x16')
        await expect(page.getByLabel('Clavier rétroéclairé')).toBeChecked()
        await expect(page.getByLabel('Lecteur d\'empreinte digitale')).not.toBeChecked()
        await expect(page.locator('[data-carte-code]')).toHaveText('R7-2X16-1T-W7-C5-KD')
        await expect(page.locator('.modeles a[aria-current="true"]')).toHaveAttribute('href', '/configurateur/?m=v740bu-2')

        await page.getByLabel('Stockage').selectOption('2t')
        await page.getByLabel('Lecteur d\'empreinte digitale').check()
        await expect(page).toHaveURL(/s=2t/)
        await expect(page).toHaveURL(/o=kdf$/)
        await expect(page.locator('[data-carte-code]')).toHaveText('R7-2X16-2T-W7-C5-KDF')
        await page.reload()
        await expect(page.getByLabel('Stockage')).toHaveValue('2t')
        await expect(page.getByLabel('Lecteur d\'empreinte digitale')).toBeChecked()

        await page.getByRole('button', { name: 'Revenir à la configuration de base' }).click()
        await expect(page.locator('[data-carte-code]')).toHaveText('R5-2X8-512-W6E-C2')
        await expect(page).toHaveURL(/\?m=v740bu-2&p=r5&r=2x8&s=512&w=w6e&c=c2$/)
    })

    test('résumé : zone aria-live mise à jour à chaque choix', async ({ page }) => {
        await page.goto(CONFIG)
        const resume = page.locator('[data-resume]')
        await expect(resume).toHaveAttribute('aria-live', 'polite')
        await page.getByLabel('Webcam').selectOption('c2')
        await expect(resume).toContainText('Webcam 2\u00A0Mpx Full HD')
        await page.getByLabel('Chargeur USB-C 65 W').check()
        await expect(resume).toContainText('Chargeur USB-C 65\u00A0W')
        // Fréquence du processeur, comme dans le catalogue : dans la liste et dans le résumé
        await expect(page.getByLabel('Processeur').locator('option[value="r7"]')).toHaveText('AMD Ryzen 7 160 (2,7\u00A0GHz, jusqu\'à 4,75\u00A0GHz)')
        await expect(resume).toContainText('AMD Ryzen 7 160 (2,7\u00A0GHz, jusqu\'à 4,75\u00A0GHz)')
    })

    test('valeurs inconnues dans l\'adresse : configuration de base', async ({ page }) => {
        await page.goto('/configurateur/?m=v740bu-2&p=zz&r=8&o=xyz')
        await expect(page.locator('[data-carte-code]')).toHaveText('R5-2X8-512-W6E-C2')
    })

    test('modèle à venir : message, pas de configuration', async ({ page }) => {
        await page.goto('/configurateur/?m=r100au')
        await expect(page.locator('[data-a-venir]')).toBeVisible()
        await expect(page.locator('[data-etape-fiche]')).toBeHidden()
    })

    test('fiche de la configuration en PDF : téléchargement', async ({ page }) => {
        const requetes = []
        page.on('request', (r) => requetes.push(r.url()))
        await page.goto(CONFIG)
        await page.waitForLoadState('networkidle')
        expect(requetes.filter((u) => /pdfmake|fiche-pdf|\/pdf\//.test(u))).toEqual([])
        const telechargement = page.waitForEvent('download')
        await page.getByRole('button', { name: 'Télécharger la fiche (PDF)' }).click()
        const fichier = await telechargement
        expect(fichier.suggestedFilename()).toMatch(/^\d{8}_MSB_Clevo_V740BU-2_TEC_R7-2X16-1T-W7-C5-KD\.pdf$/)
        const pdf = fs.readFileSync(await fichier.path())
        expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
        expect(pdf.length).toBeGreaterThan(10000)
    })

    test('fiche ouverte dans un nouvel onglet', async ({ page, context }) => {
        await page.goto(CONFIG)
        const onglet = context.waitForEvent('page')
        await page.getByRole('button', { name: 'Ouvrir dans le navigateur' }).click()
        const nouvelOnglet = await onglet
        // Navigateur avec lecteur PDF : adresse blob: ; Chromium sans interface (tests) : le PDF est téléchargé
        await Promise.race([
            expect.poll(() => nouvelOnglet.url()).toMatch(/^blob:/),
            nouvelOnglet.waitForEvent('download'),
        ])
        await expect(page.locator('[data-etat]')).toHaveText('Fiche ouverte dans un nouvel onglet.')
    })

    test('copie du lien de la configuration', async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write'])
        await page.goto(CONFIG)
        await page.getByRole('button', { name: 'Copier le lien de cette configuration' }).click()
        await expect(page.locator('[data-etat]')).toHaveText('Lien copié dans le presse-papiers.')
        expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/configurateur\/\?m=v740bu-2&p=r7/)
    })
})

test.describe('Sans JavaScript', () => {
    test.use({ javaScriptEnabled: false })
    test('le configurateur renvoie vers le catalogue', async ({ page }) => {
        await page.goto('/configurateur/')
        await expect(page.locator('[data-configurateur]')).toBeHidden()
        await expect(page.locator('main').getByRole('link', { name: 'catalogue' })).toHaveAttribute('href', '/catalogue/')
    })
    test('le catalogue liste tous les modèles, sans filtres', async ({ page }) => {
        await page.goto('/catalogue/')
        await expect(page.locator('[data-filtres]')).toBeHidden()
        await expect(page.locator('.modeles li')).toHaveCount(11)
    })
})

// Mise en page : aucune barre de défilement horizontale à 375, 800 et 1 280 px ; colonnes empilées sur téléphone
for (const largeur of [375, 800, 1280]) {
    test(`pas de débordement horizontal à ${largeur} px`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: 900 })
        for (const url of ['/catalogue/', '/catalogue/v740bu-2/', CONFIG, '/']) {
            await page.goto(url)
            const largeurs = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
            expect(largeurs[0], url).toBeLessThanOrEqual(largeurs[1])
        }
        await page.goto('/catalogue/v740bu-2/')
        const [gauche, droite] = await Promise.all(['.catalogue-gauche', '.catalogue-droite'].map((s) => page.locator(s).boundingBox()))
        if (largeur < 769) expect(droite.y).toBeGreaterThan(gauche.y + gauche.height - 1)
        else expect(droite.x).toBeGreaterThan(gauche.x)
    })
}
