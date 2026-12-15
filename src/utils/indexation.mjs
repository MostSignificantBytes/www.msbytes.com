// Pages exclues des moteurs de recherche (balise noindex) et du plan du site, en production comme ailleurs :
// pages de mot-clé (un ou deux articles chacune, contenu jugé pauvre) et page de remerciement du formulaire.
// Utilisé par Layout (balise robots), astro.config.mjs (plan du site) et scripts/check-dist.mjs (contrôle).
const HORS_INDEX = /^\/(en\/)?(tags\/[^/]+|contact\/thanks)\/$/

// path : adresse de la page (« /tags/wi-fi/ ») ou adresse complète (« https://www.msbytes.com/tags/wi-fi/ »)
export const indexable = (path) => !HORS_INDEX.test(path.replace(/^https?:\/\/[^/]+/, ''))
