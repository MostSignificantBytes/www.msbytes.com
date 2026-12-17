// Pages exclues des moteurs de recherche (balise noindex) et du plan du site, en production comme ailleurs :
// pages de mot-clé (un ou deux articles chacune, contenu jugé pauvre), page de remerciement du formulaire et
// pages des modèles du catalogue dont la fiche est à venir (statut « a-venir » dans src/data/catalogue/).
// Utilisé par Layout (balise robots), astro.config.mjs (plan du site) et scripts/check-dist.mjs (contrôle).
import fs from 'node:fs'
import path from 'node:path'

const HORS_INDEX = /^\/(en\/)?(tags\/[^/]+|contact\/thanks)\/$/

// Modèles « fiche à venir », lus dans les données (build et contrôles sont lancés depuis la racine du dépôt)
const CATALOGUE = path.join(process.cwd(), 'src', 'data', 'catalogue')
const A_VENIR = new Set(
    fs.readdirSync(CATALOGUE)
        .filter((f) => f.endsWith('.json'))
        .filter((f) => JSON.parse(fs.readFileSync(path.join(CATALOGUE, f), 'utf8')).statut === 'a-venir')
        .map((f) => `/catalogue/${f.slice(0, -'.json'.length)}/`)
)

// url : adresse de la page (« /tags/wi-fi/ ») ou adresse complète (« https://www.msbytes.com/tags/wi-fi/ »)
export const indexable = (url) => {
    const chemin = url.replace(/^https?:\/\/[^/]+/, '')
    return !HORS_INDEX.test(chemin) && !A_VENIR.has(chemin)
}
