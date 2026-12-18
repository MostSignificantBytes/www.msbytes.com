// Catalogue du matériel : fonctions communes aux pages Catalogue et Configurateur et aux fiches PDF.
// Module sans dépendance, utilisé au build (Astro) et dans le navigateur (configurateur, génération PDF).
// Données : un fichier JSON par modèle dans src/data/catalogue/ (schéma vérifié par src/content.config.js).

// Espaces insécables à la française : fine (U+202F) devant « ; : ! ? », à l'intérieur des guillemets et entre
// les milliers ; normale (U+00A0) entre un nombre et son unité, autour du signe × et dans « 12 h 50 ».
const FINE = '\u202F'
const INSECABLE = '\u00A0'
const UNITES = 'Go|To|GHz|Wh|W|V|A|kg|cm|mm|Mpx|h|min|minutes|Mbit/s|MT/s|%|pouces|emplacements?|haut-parleurs|USB'
export const typo = (texte) =>
    String(texte ?? '')
        .replace(/ ([;:!?»])/g, FINE + '$1')
        .replace(/« /g, '«' + FINE)
        .replace(/(\d) (\d{3})(?!\d)/g, '$1' + FINE + '$2')
        .replace(/(\d) h (\d)/g, '$1' + INSECABLE + 'h' + INSECABLE + '$2')
        .replace(new RegExp(`(\\d) (?=(?:${UNITES})(?![\\p{L}\\d]))`, 'gu'), '$1' + INSECABLE)
        .replace(/ × /g, INSECABLE + '×' + INSECABLE)
        .replace(/(\d) ×/g, '$1' + INSECABLE + '×')

// Taille d'écran affichée (filtres, listes) : « 15,6 pouces », « Mini PC ».
export const libelleTaille = (modele) =>
    modele.format === 'mini-pc' ? 'Mini PC' : `${String(modele.taille).replace('.', ',')} pouces`

// Valeur de filtre de la taille : « 15.6 », « mini-pc ».
export const cleTaille = (modele) => (modele.format === 'mini-pc' ? 'mini-pc' : String(modele.taille))

// Tri des modèles : par taille (Mini PC en dernier), puis par référence.
export const trierModeles = (modeles) =>
    [...modeles].sort((a, b) => (a.taille ?? 99) - (b.taille ?? 99) || a.reference.localeCompare(b.reference))

// Valeurs proposées par les filtres, dans l'ordre d'affichage.
export const valeursFiltres = (modeles) => {
    const tailles = new Map()
    for (const m of trierModeles(modeles)) tailles.set(cleTaille(m), libelleTaille(m))
    const plateformes = [...new Set(modeles.map((m) => m.plateforme))].sort()
    return { tailles: [...tailles].map(([valeur, libelle]) => ({ valeur, libelle })), plateformes }
}

// Configuration : { choix: { processeur: 'r7', … }, options: ['k', 'd'] } (options dans l'ordre des données).
export const configurationBase = (modele) => ({
    choix: Object.fromEntries(Object.entries(modele.choix).map(([cle, liste]) => [cle, liste.base])),
    options: [],
})

const valeurChoisie = (modele, cle, config) => {
    const liste = modele.choix[cle]
    return liste.valeurs.find((v) => v.id === config.choix[cle]) || liste.valeurs.find((v) => v.id === liste.base)
}

// Lecture de l'adresse : ?m=v740bu-2&p=r7&r=2x16&s=1t&w=w7&c=c5&o=kd ; valeur inconnue → configuration de base.
export const lireConfiguration = (modele, params) => {
    const config = configurationBase(modele)
    for (const [cle, liste] of Object.entries(modele.choix)) {
        const valeur = params.get(liste.param)
        if (liste.valeurs.some((v) => v.id === valeur)) config.choix[cle] = valeur
    }
    const lettres = (params.get('o') || '').toLowerCase()
    config.options = modele.options.filter((o) => lettres.includes(o.id)).map((o) => o.id)
    return config
}

// Écriture de l'adresse (paramètres courts, options dans l'ordre des données).
export const ecrireConfiguration = (id, modele, config) => {
    const params = new URLSearchParams({ m: id })
    for (const [cle, liste] of Object.entries(modele.choix)) params.set(liste.param, valeurChoisie(modele, cle, config).id)
    const options = modele.options.filter((o) => config.options.includes(o.id)).map((o) => o.id).join('')
    if (options) params.set('o', options)
    return params.toString()
}

// Code de configuration : « R7-2X16-1T-W7-C5-KD » (codes des choix, puis lettres des options).
export const codeConfiguration = (modele, config) => {
    const codes = Object.keys(modele.choix).map((cle) => valeurChoisie(modele, cle, config).code)
    const options = modele.options.filter((o) => config.options.includes(o.id)).map((o) => o.code).join('')
    return [...codes, ...(options ? [options] : [])].join('-')
}

// Lignes d'une configuration : { titre, lignes: [{ libelle, valeur }] } par section.
// Libellé d'une valeur au choix sur sa ligne de fiche, avec sa précision éventuelle : « AMD Ryzen 7 160 (2,7 GHz, jusqu'à 4,75 GHz) »
const libelleValeur = (ligne, v) => (ligne.precision ? `${v.libelle} (${v.details[ligne.precision]})` : v.libelle)

// Libellé d'une valeur de la liste cle, avec la même précision que dans les fiches (ex. fréquence du processeur) :
// listes et résumé du configurateur.
export const libelleChoix = (modele, cle, v) => {
    const ligne = modele.sections.flatMap((s) => s.lignes).find((l) => l.choix === cle) ?? {}
    return libelleValeur(ligne, v)
}

export const ficheConfiguration = (modele, config) =>
    modele.sections.map((section) => ({
        titre: section.titre,
        lignes: section.lignes.map((ligne) => {
            let valeur = ligne.valeur
            if (ligne.choix) valeur = libelleValeur(ligne, valeurChoisie(modele, ligne.choix, config))
            if (ligne.depend) valeur = valeurChoisie(modele, ligne.depend, config).details[ligne.champ]
            if (ligne.option && config.options.includes(ligne.option)) valeur = modele.options.find((o) => o.id === ligne.option).valeur
            return { libelle: ligne.libelle, valeur }
        }),
    }))

// Lignes de la fiche générale : { libelle, valeurs: [...], etiquette: 'choix' | 'option' | undefined }.
export const ficheGenerale = (modele) =>
    modele.sections.map((section) => ({
        titre: section.titre,
        lignes: section.lignes.map((ligne) => {
            if (ligne.choix) return { libelle: ligne.libelle, valeurs: modele.choix[ligne.choix].valeurs.map((v) => libelleValeur(ligne, v)), etiquette: 'choix' }
            if (ligne.depend) {
                // Seules les valeurs qui apportent l'équipement sont montrées (pas de « Webcam 5 Mpx : Non »)
                const valeurs = modele.choix[ligne.depend].valeurs
                    .filter((v) => v.details[ligne.champ] !== 'Non')
                    .map((v) => `${v.libelle} : ${v.details[ligne.champ]}`)
                return { libelle: ligne.libelle, valeurs }
            }
            const option = ligne.option && modele.options.find((o) => o.id === ligne.option)
            // Sans l'option, l'équipement est absent (« Non ») : l'étiquette « Option » suffit, seule l'option est montrée
            if (option && ligne.valeur === 'Non') return { libelle: ligne.libelle, valeurs: [option.resume ?? option.valeur], etiquette: 'option' }
            if (option || ligne.commande) {
                const valeurs = [`De série — ${ligne.valeur}`]
                if (ligne.commande) valeurs.push(`Sur commande — ${ligne.commande}`)
                if (option) valeurs.push(`Option : ${option.resume ?? option.valeur}`)
                return { libelle: ligne.libelle, valeurs, ...(option ? { etiquette: 'option' } : {}) }
            }
            return { libelle: ligne.libelle, valeurs: [ligne.valeur] }
        }),
    }))

// Référence du document : AAAAMMJJ_MSB_Clevo_V740BU-2_TEC_<code> (code de configuration ou GEN).
export const referenceDocument = (modele, date, code) => {
    const jour = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
    return `${jour}_MSB_${modele.constructeur}_${modele.reference}_TEC_${code}`
}

// Règles commerciales MSB, valables pour tous les modèles complets. Renvoie la liste des écarts (vide si conforme).
// - puce TPM 2.0 toujours présente, jamais en option ;
// - une seule batterie (la plus grande du modèle) ;
// - mémoire vive de 16 Go au minimum ;
// - Wi-Fi : uniquement Wi-Fi 6E et Wi-Fi 7 génériques (pas de référence Intel, pas de Wi-Fi 6) ;
// - webcam de 2 Mpx Full HD au minimum ;
// - tirets courts uniquement (ni tiret demi-cadratin ni cadratin).
export const controlerRegles = (modele) => {
    if (modele.statut !== 'complet') return []
    const ecarts = []
    const lignes = modele.sections.flatMap((s) => s.lignes)
    const textes = JSON.stringify(modele)
    const tpm = lignes.filter((l) => /TPM/.test(l.valeur || ''))
    if (!tpm.some((l) => /TPM 2\.0/.test(l.valeur) && !l.option)) ecarts.push('puce TPM 2.0 absente ou en option')
    if (modele.options.some((o) => /TPM/.test(o.libelle + o.valeur))) ecarts.push('TPM proposée en option')
    const batteries = lignes.filter((l) => l.libelle === 'Batterie')
    if (batteries.length !== 1 || batteries[0].option || batteries[0].choix) ecarts.push('une seule batterie, sans choix ni option')
    for (const v of modele.choix.memoire?.valeurs || []) if (parseInt(v.libelle, 10) < 16) ecarts.push(`mémoire de moins de 16 Go : ${v.libelle}`)
    for (const v of modele.choix.wifi?.valeurs || []) {
        if (!/^Wi-Fi (6E|7)\b/.test(v.libelle) || /Intel/i.test(v.libelle)) ecarts.push(`Wi-Fi non autorisé : ${v.libelle}`)
    }
    for (const v of modele.choix.webcam?.valeurs || []) {
        const mpx = parseFloat((/(\d+(?:,\d+)?) Mpx/.exec(v.libelle) || [])[1]?.replace(',', '.'))
        if (!(mpx >= 2)) ecarts.push(`webcam de moins de 2 Mpx : ${v.libelle}`)
    }
    if (/[\u2013—]/.test(textes)) ecarts.push('tiret demi-cadratin ou cadratin')
    for (const l of lignes) {
        if (l.choix && !modele.choix[l.choix]) ecarts.push(`liste « ${l.choix} » inconnue`)
        if (l.depend && !modele.choix[l.depend]?.valeurs.every((v) => v.details?.[l.champ])) ecarts.push(`valeur « ${l.champ} » absente pour « ${l.depend} »`)
        if (l.option && !modele.options.some((o) => o.id === l.option)) ecarts.push(`option « ${l.option} » inconnue`)
        if (l.precision && !modele.choix[l.choix]?.valeurs.every((v) => v.details?.[l.precision])) ecarts.push(`précision « ${l.precision} » absente pour « ${l.choix} »`)
    }
    for (const [cle, liste] of Object.entries(modele.choix)) {
        if (!liste.valeurs.some((v) => v.id === liste.base)) ecarts.push(`configuration de base absente de « ${cle} »`)
    }
    return ecarts
}
