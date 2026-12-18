// Fiches techniques PDF générées dans le navigateur avec pdfmake (essai).
// Ce module et pdfmake ne sont chargés qu'au clic sur un bouton PDF (import dynamique), jamais au chargement
// de la page. Polices Liberation Sans (licence OFL) et logo servis par le site (public/pdf/).
// Deux documents à partir des mêmes données (src/data/catalogue/*.json) :
// - fiche d'une configuration (config fournie) ;
// - fiche générale (config absente) : listes « au choix » et options.
// Charte MSB : A4 portrait, marges 2,5 cm en haut et en bas, 2 cm sur les côtés, texte 10 pt #101820, titre bleu,
// sous-titre gris, filet jaune, un titre numéroté par tableau (jamais séparé de son tableau), en-tête et pied de page.
import { typo as typoSite, ficheConfiguration, ficheGenerale, codeConfiguration, referenceDocument } from '../utils/catalogue.js'

// Typographie du PDF : celle du site, plus l'apostrophe typographique (charte, 5.6)
const typo = (texte) => typoSite(texte).replace(/'/g, '\u2019')

const CM = 72 / 2.54
const BLEU = '#003399'
const GRIS = '#53565A'
const JAUNE = '#FFCC00'
const NOIR = '#101820'
const ALTERNE = '#F5F7FB'
const FILET = '#C9D1E6'
const PROPRIETE = 'Ce document est la propriété de Most Significant Bytes SAS. Il ne peut être reproduit ou communiqué sans son autorisation écrite.'

// Mesures de l'essai (chargement de pdfmake, génération) : lues par les tests Playwright et le rapport.
const mesures = (window.msbMesuresPdf ||= [])

let pdfMakePromesse
const chargerPdfMake = () => {
    pdfMakePromesse ||= import('pdfmake/build/pdfmake.js').then((module) => {
        const pdfMake = module.default || module
        const adresse = (chemin) => new URL(chemin, window.location.href).href
        pdfMake.fonts = {
            Liberation: {
                normal: adresse('/pdf/LiberationSans-Regular.ttf'),
                bold: adresse('/pdf/LiberationSans-Bold.ttf'),
                italics: adresse('/pdf/LiberationSans-Regular.ttf'),
                bolditalics: adresse('/pdf/LiberationSans-Bold.ttf'),
            },
        }
        // Ressources acceptées : uniquement celles du site
        pdfMake.setUrlAccessPolicy((url) => new URL(url).origin === window.location.origin)
        pdfMake.setUrlResourceCaching(true)
        return pdfMake
    })
    return pdfMakePromesse
}

const dateCourte = (date) => `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`

// Étiquette « Au choix » ou « Option » dans la colonne des caractéristiques
const ETIQUETTES = {
    choix: { text: '\u00A0Au choix\u00A0', color: BLEU, background: '#E6EBF5' },
    option: { text: '\u00A0Option\u00A0', color: NOIR, background: JAUNE },
}
const etiquette = (cle) => ({ ...ETIQUETTES[cle], bold: true, fontSize: 8 })

// Tableau à deux colonnes égales, texte 9 pt : en-tête bleu à texte blanc gras centré (6 pt au-dessus et au-dessous),
// lignes alternées (5 pt), filets horizontaux fins seulement, filet bleu en bas, pas de filet vertical
const DISPOSITION = {
    hLineWidth: (i, node) => (i === 0 ? 0 : i === node.table.body.length ? 1 : 0.5),
    hLineColor: (i, node) => (i === node.table.body.length ? BLEU : FILET),
    vLineWidth: () => 0,
    fillColor: (ligne) => (ligne === 0 ? BLEU : ligne % 2 === 0 ? ALTERNE : null),
    paddingLeft: () => 6,
    paddingRight: () => 6,
    paddingTop: (ligne) => (ligne === 0 ? 6 : 5),
    paddingBottom: (ligne) => (ligne === 0 ? 6 : 5),
}

const tableau = (lignes) => ({
    table: {
        widths: ['*', '*'],
        dontBreakRows: true,
        headerRows: 1,
        body: [
            [{ text: 'Caractéristique', style: 'entete' }, { text: 'Valeur', style: 'entete' }],
            ...lignes.map((ligne) => ligne.map((cellule) => ({ ...(typeof cellule === 'string' ? { text: cellule } : cellule), verticalAlignment: 'middle' }))),
        ],
    },
    layout: DISPOSITION,
    fontSize: 9,
})

// Un titre de section numéroté (Titre 1 du modèle de fiche technique : 18 pt, gras, bleu, filet jaune dessous)
// et son tableau, insécables : les tableaux de dix lignes ou moins ne sont jamais coupés (charte, 7.4)
const LARGEUR = 21 * CM - 4 * CM
const filet = (couleur, epaisseur) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: LARGEUR, y2: 0, lineWidth: epaisseur, lineColor: couleur }] })
const section = (numero, titre, lignes) => ({
    unbreakable: true,
    stack: [
        { text: typo(`${numero}. ${titre}`), style: 'section' },
        { ...filet(JAUNE, 1.5), margin: [0, 0, 0, 9] },
        tableau(lignes),
    ],
})

export async function genererFiche({ modele, config, action, fenetre }) {
    const t0 = performance.now()
    const pdfMake = await chargerPdfMake()
    const t1 = performance.now()
    const date = new Date()
    const code = config ? codeConfiguration(modele, config) : 'GEN'
    const reference = referenceDocument(modele, date, code)
    const version = modele.document.version
    const titreDoc = `Fiche technique ${modele.nom}`

    const sections = config
        ? ficheConfiguration(modele, config).map((s, i) =>
            section(i + 1, s.titre, s.lignes.map((l) => [{ text: typo(l.libelle), bold: true }, typo(l.valeur)])))
        : ficheGenerale(modele).map((s, i) =>
            section(i + 1, s.titre, s.lignes.map((l) => [
                { text: [typo(l.libelle), ...(l.etiquette ? [' ', etiquette(l.etiquette)] : [])], bold: true },
                l.valeurs.length > 1 ? { ul: l.valeurs.map(typo), markerColor: GRIS } : typo(l.valeurs[0]),
            ])))

    const introduction = config
        ? [{ text: typo(`Configuration ${code} : ${modele.nom}, ${modele.constructeur} ${modele.reference}.`), margin: [0, 0, 0, 12] }]
        : [
            { text: typo('Fiche générale : toutes les configurations proposées.'), margin: [0, 0, 0, 4] },
            { text: [etiquette('choix'), typo(' — Sélectionnez l\'une des possibilités proposées.')], margin: [0, 0, 0, 2] },
            { text: [etiquette('option'), typo(' — Personnalisez votre équipement selon vos besoins.')], margin: [0, 0, 0, 12] },
        ]

    const definition = {
        pageSize: 'A4',
        pageOrientation: 'portrait',
        pageMargins: [2 * CM, 2.5 * CM, 2 * CM, 2.5 * CM],
        language: 'fr-FR',
        tagged: true,
        displayTitle: true,
        version: '1.7',
        subset: 'PDF/UA',
        info: {
            title: titreDoc,
            author: 'Most Significant Bytes SAS',
            subject: reference,
            keywords: `${modele.reference}, ${modele.constructeur}, fiche technique`,
            creator: 'www.msbytes.com',
            producer: 'pdfmake',
        },
        defaultStyle: { font: 'Liberation', fontSize: 10, color: NOIR, lineHeight: 1.2 },
        styles: {
            titre: { fontSize: 28, bold: true, color: BLEU },
            soustitre: { fontSize: 14, color: GRIS, margin: [0, 2, 0, 6] },
            section: { fontSize: 18, bold: true, color: BLEU, margin: [0, 18, 0, 4] },
            entete: { bold: true, color: '#FFFFFF', alignment: 'center' },
            piedpage: { fontSize: 8, color: GRIS },
        },
        images: { logo: new URL('/pdf/logo-msb.png', window.location.href).href },
        // En-tête : logo de 8 mm de haut à gauche, titre court à droite, filet gris clair dessous
        header: () => ({
            margin: [2 * CM, 1 * CM, 2 * CM, 0],
            stack: [
                {
                    columns: [
                        { image: 'logo', height: 0.8 * CM, width: (0.8 * CM * 240) / 87 },
                        { text: typo(titreDoc), alignment: 'right', fontSize: 8, color: GRIS, margin: [0, 10, 0, 0] },
                    ],
                },
                { ...filet(FILET, 0.5), margin: [0, 4, 0, 0] },
            ],
        }),
        footer: (page, pages) => ({
            margin: [2 * CM, 0.9 * CM, 2 * CM, 0],
            stack: [
                {
                    columns: [
                        { text: modele.document.classification, width: 'auto', style: 'piedpage' },
                        { text: `${reference} - v${version} - ${dateCourte(date)}`, alignment: 'center', style: 'piedpage' },
                        { text: `Page ${page}\u202F/\u202F${pages}`, width: 'auto', style: 'piedpage' },
                    ],
                    columnGap: 8,
                },
                { text: typo(PROPRIETE), alignment: 'center', fontSize: 7, color: GRIS, margin: [0, 6, 0, 0] },
            ],
        }),
        content: [
            { text: modele.nom, style: 'titre' },
            { text: config ? 'Fiche technique' : 'Fiche technique générale', style: 'soustitre' },
            { ...filet(JAUNE, 2), margin: [0, 0, 0, 10] },
            ...introduction,
            ...sections,
        ],
    }

    const pdf = pdfMake.createPdf(definition)
    const nom = `${reference}.pdf`
    let blob
    if (action === 'ouvrir' && fenetre) {
        await pdf.open(fenetre)
    } else if (action === 'blob') {
        blob = await pdf.getBlob()
    } else {
        await pdf.download(nom)
    }
    const t2 = performance.now()
    mesures.push({ action, code, chargement: Math.round(t1 - t0), generation: Math.round(t2 - t1), taille: blob?.size })
    return { nom, reference, blob }
}
