// Étapes après « astro build » :
// 1. plan du site publié aussi sous /sitemap.xml ;
// 2. médias publiés aussi sous /img/ ;
// 3. copie du back-office Sveltia CMS (paquet npm @sveltia/cms, version figée) dans dist/admin, avec sa traduction
//    et ses polices : aucune ressource extérieure au chargement (décision D3) ;
// 4. date de dernière modification (<lastmod>) dans le plan du site.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const DIST = 'dist'

const files = (dir, test) =>
    fs.readdirSync(dir, { recursive: true })
        .map((name) => path.join(dir, name))
        .filter((file) => test(file) && fs.statSync(file).isFile())

// 1. Plan du site : /sitemap.xml (adresse déclarée dans robots.txt et la Search Console)
fs.copyFileSync(path.join(DIST, 'sitemap-index.xml'), path.join(DIST, 'sitemap.xml'))

// 2. Médias aussi publiés sous /img/ (adresses de l'ancien site et aperçus du back-office) ;
//    les pages utilisent les versions optimisées de /_astro/.
const MEDIA = path.join('src', 'assets', 'img')
fs.mkdirSync(path.join(DIST, 'img'), { recursive: true })
for (const name of fs.readdirSync(MEDIA)) fs.copyFileSync(path.join(MEDIA, name), path.join(DIST, 'img', name))

// 3. Sveltia CMS : script principal et modules chargés à la demande (dossier chunks/, lu à côté du script)
const sveltia = path.join('node_modules', '@sveltia', 'cms', 'dist')
const admin = path.join(DIST, 'admin')
fs.copyFileSync(path.join(sveltia, 'sveltia-cms.js'), path.join(admin, 'sveltia-cms.js'))
fs.cpSync(path.join(sveltia, 'chunks'), path.join(admin, 'chunks'), {
    recursive: true,
    filter: (src) => !src.endsWith('.map'),
})
const version = JSON.parse(fs.readFileSync(path.join('node_modules', '@sveltia', 'cms', 'package.json'))).version

// Traductions de l'interface et polices, servies par le site au lieu des CDN unpkg.com et cdn.jsdelivr.net.
// Les adresses sont remplacées dans le script copié ; le build échoue si l'une d'elles n'y figure pas
// (nouvelle version de Sveltia CMS : vérifier les versions des paquets de polices dans package.json).
const LOCALES = ['fr', 'en-US']
fs.mkdirSync(path.join(admin, 'locales'), { recursive: true })
for (const locale of LOCALES)
    fs.copyFileSync(path.join('node_modules', '@sveltia', 'cms', 'locales', `${locale}.json`), path.join(admin, 'locales', `${locale}.json`))
const pkgVersion = (name) => JSON.parse(fs.readFileSync(path.join('node_modules', name, 'package.json'))).version
const FONTS = [
    ['@fontsource-variable/material-symbols-outlined', 'material-symbols-outlined:vf', 'material-symbols-outlined-latin-wght-normal.woff2', 'latin-wght-normal.woff2'],
    ['@fontsource-variable/source-sans-3', 'source-sans-3:vf', 'source-sans-3-latin-wght-normal.woff2', 'latin-wght-normal.woff2'],
    ['@fontsource/noto-mono', 'noto-mono', 'noto-mono-latin-400-normal.woff2', 'latin-400-normal.woff2'],
]
fs.mkdirSync(path.join(admin, 'fonts'), { recursive: true })
const replacements = [
    [`https://unpkg.com/@sveltia/cms@${version}/locales`, '/admin/locales'],
    // Recherche d'une nouvelle version sur unpkg.com : remplacée par un fichier local (version figée, mises à jour par Dependabot)
    ['`https://unpkg.com/${t}${e?`@${e}`:``}/package.json`', '`/admin/version.json`'],
]
fs.writeFileSync(path.join(admin, 'version.json'), JSON.stringify({ version }))
for (const [pkg, cdnName, file, cdnFile] of FONTS) {
    fs.copyFileSync(path.join('node_modules', pkg, 'files', file), path.join(admin, 'fonts', file))
    replacements.push([`https://cdn.jsdelivr.net/fontsource/fonts/${cdnName}@${pkgVersion(pkg)}/${cdnFile}`, `/admin/fonts/${file}`])
}
const script = path.join(admin, 'sveltia-cms.js')
let code = fs.readFileSync(script, 'utf8')
for (const [from, to] of replacements) {
    if (!code.includes(from)) throw new Error(`Back-office : adresse introuvable dans sveltia-cms.js : ${from}`)
    code = code.replaceAll(from, to)
}
fs.writeFileSync(script, code)
console.log(`Back-office : Sveltia CMS ${version} copié dans ${admin} (traductions ${LOCALES.join(', ')} et ${FONTS.length} polices hébergées)`)

// 4. Plan du site : <lastmod> = date de la dernière modification du texte des contenus dont dépend chaque page
//    (dist/lastmod-sources.json, produit par src/pages/lastmod-sources.json.js). Date d'un contenu : celle du
//    dernier commit qui le modifie après le commit « depuis_commit » de src/data/lastmod.json (hors commits ignorés),
//    sinon la date vérifiée enregistrée dans ce fichier, sinon aucune. Page : la plus récente de ses contenus.
//    Sans historique Git complet (clone superficiel), seules les dates enregistrées sont utilisées.
const LASTMOD = JSON.parse(fs.readFileSync(path.join('src', 'data', 'lastmod.json'), 'utf8'))
const sourcesFile = path.join(DIST, 'lastmod-sources.json')
const sources = JSON.parse(fs.readFileSync(sourcesFile, 'utf8'))
fs.rmSync(sourcesFile)
const git = (...args) => {
    try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' }
}
const fullHistory = git('rev-parse', '--is-shallow-repository') === 'false'
const fileDate = (id) => {
    if (fullHistory) {
        const log = git('log', '--format=%H %cI', `${LASTMOD.depuis_commit}..HEAD`, '--', path.join('src', 'content', id + '.md'))
        const commit = log.split('\n').filter(Boolean).map((line) => line.split(' ')).find(([hash]) => !LASTMOD.commits_ignores.some((c) => hash.startsWith(c)))
        if (commit) return commit[1]
    }
    return LASTMOD.fichiers[id] || null
}
const dateOf = (url) => (sources[url] || []).map(fileDate).filter(Boolean).sort((a, b) => new Date(b) - new Date(a))[0] || null
const SITEMAP = path.join(DIST, 'sitemap-0.xml')
let dated = 0
let total = 0
const xml = fs.readFileSync(SITEMAP, 'utf8').replace(/<url><loc>([^<]+)<\/loc>/g, (match, loc) => {
    total++
    const date = dateOf(new URL(loc).pathname)
    if (!date) return match
    dated++
    return `<url><loc>${loc}</loc><lastmod>${date}</lastmod>`
})
fs.writeFileSync(SITEMAP, xml)
console.log(`Plan du site : date de modification pour ${dated} adresses sur ${total}${fullHistory ? '' : ' (historique Git incomplet : dates enregistrées seulement)'}`)
