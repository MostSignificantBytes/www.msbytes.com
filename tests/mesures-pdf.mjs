// Mesures de l'essai pdfmake sur le site construit : poids chargé au clic, temps de génération sur ordinateur et
// sur téléphone simulé (processeur ralenti, réseau 4G), poids des PDF. Les PDF produits sont gardés pour contrôle.
// Usage : node tests/mesures-pdf.mjs [dist] [sortie]   (après npm run build)
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'

const [dist = 'dist', sortie = 'mesures-pdf'] = process.argv.slice(2)
const PORT = 4413
const BASE = `http://localhost:${PORT}`
const ESSAIS = 5
fs.mkdirSync(sortie, { recursive: true })

// Poids des fichiers chargés au clic : brut, gzip et brotli (compression appliquée par Netlify selon le type)
const poids = (fichier) => {
    const octets = fs.readFileSync(fichier)
    return {
        fichier: path.relative(dist, fichier).replace(/\\/g, '/'),
        brut: octets.length,
        gzip: zlib.gzipSync(octets, { level: 9 }).length,
        brotli: zlib.brotliCompressSync(octets).length,
    }
}
const astro = fs.readdirSync(path.join(dist, '_astro')).filter((f) => /^(pdfmake|fiche-pdf|preload-helper)\..*\.js$/.test(f))
const fichiers = [...astro.map((f) => path.join(dist, '_astro', f)), ...['LiberationSans-Regular.ttf', 'LiberationSans-Bold.ttf', 'logo-msb.png'].map((f) => path.join(dist, 'pdf', f))]
const poidsClic = fichiers.map(poids)

const serveur = spawn(process.execPath, ['tests/serve.mjs', dist, String(PORT)], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 800))
const navigateur = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {})

const PROFILS = {
    ordinateur: { viewport: { width: 1280, height: 900 } },
    'téléphone (processeur ÷ 4, 4G)': { viewport: { width: 375, height: 812 }, cpu: 4, reseau: { latency: 85, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 } },
    'téléphone d\'entrée de gamme (processeur ÷ 6, 4G)': { viewport: { width: 375, height: 812 }, cpu: 6, reseau: { latency: 85, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 } },
}
const DOCUMENTS = {
    configuration: { url: '/configurateur/?m=v740bu-2&p=r7&r=2x16&s=1t&w=w7&c=c5&o=kd', bouton: 'Télécharger la fiche (PDF)' },
    generale: { url: '/catalogue/v740bu-2/', bouton: 'Télécharger la fiche générale (PDF)' },
}

const mediane = (valeurs) => [...valeurs].sort((a, b) => a - b)[Math.floor(valeurs.length / 2)]
const resultats = []
for (const [profil, options] of Object.entries(PROFILS)) {
    for (const [document, { url, bouton }] of Object.entries(DOCUMENTS)) {
        const premier = []
        const suivant = []
        for (let i = 0; i < ESSAIS; i++) {
            // Contexte neuf à chaque essai : cache vide, premier clic = chargement de pdfmake et des polices
            const contexte = await navigateur.newContext({ viewport: options.viewport, acceptDownloads: true })
            const page = await contexte.newPage()
            const cdp = await contexte.newCDPSession(page)
            if (options.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: options.cpu })
            if (options.reseau) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...options.reseau })
            await page.goto(BASE + url, { waitUntil: 'networkidle' })
            for (const liste of [premier, suivant]) {
                const debut = Date.now()
                const telechargement = page.waitForEvent('download')
                await page.getByRole('button', { name: bouton }).click()
                const fichier = await telechargement
                const duree = Date.now() - debut
                const mesure = (await page.evaluate(() => window.msbMesuresPdf)).at(-1)
                liste.push({ duree, ...mesure })
                if (i === 0 && liste === premier && profil === 'ordinateur') {
                    await fichier.saveAs(path.join(sortie, fichier.suggestedFilename()))
                }
                await page.waitForFunction(() => !document.querySelector('button[disabled]'))
            }
            await contexte.close()
        }
        resultats.push({
            profil,
            document,
            premierClic: { total: mediane(premier.map((m) => m.duree)), chargement: mediane(premier.map((m) => m.chargement)), generation: mediane(premier.map((m) => m.generation)) },
            clicSuivant: { total: mediane(suivant.map((m) => m.duree)), generation: mediane(suivant.map((m) => m.generation)) },
        })
    }
}
await navigateur.close()
serveur.kill()

const pdf = fs.readdirSync(sortie).filter((f) => f.endsWith('.pdf')).map((f) => ({ fichier: f, octets: fs.statSync(path.join(sortie, f)).size }))
const rapport = { date: new Date().toISOString(), essais: ESSAIS, poidsClic, resultats, pdf }
fs.writeFileSync(path.join(sortie, 'mesures.json'), JSON.stringify(rapport, null, 2))
console.table(poidsClic)
console.table(resultats.map((r) => ({ profil: r.profil, document: r.document, '1er clic (ms)': r.premierClic.total, 'dont chargement': r.premierClic.chargement, 'génération': r.premierClic.generation, 'clic suivant (ms)': r.clicSuivant.total })))
console.table(pdf)
