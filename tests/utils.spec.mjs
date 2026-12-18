// Fonctions du site testées sans navigateur.
import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import kebabCase from '../src/utils/kebabCase.js'
import { controlerRegles, typo, lireConfiguration, ecrireConfiguration, codeConfiguration, configurationBase, ficheConfiguration, ficheGenerale } from '../src/utils/catalogue.js'

// Adresses des pages de mot-clé : mêmes résultats que kebabCase de lodash (remplacé le 26/11/2026).
test('kebabCase : adresses des mots-clés', () => {
    const cases = {
        'modèle osi': 'modele-osi',
        réseau: 'reseau',
        présentation: 'presentation',
        'wi-fi': 'wi-fi',
        'data link': 'data-link',
        Application: 'application',
        'Wi-Fi 6E': 'wi-fi-6-e',
        '802.1X': '802-1-x',
        IPv6: 'i-pv-6',
        XMLHttpRequest: 'xml-http-request',
        "l'été": 'lete',
        Straße: 'strasse',
        œuvre: 'oeuvre',
        'TCP/IP': 'tcp-ip',
        '  ': '',
    }
    for (const [tag, path] of Object.entries(cases)) expect(kebabCase(tag), tag).toBe(path)
})

// Catalogue : règles commerciales MSB, vérifiées sur chaque modèle complet (et au build par le schéma).
const modeles = fs.readdirSync('src/data/catalogue').map((f) => JSON.parse(fs.readFileSync(`src/data/catalogue/${f}`, 'utf8')))
const v740 = JSON.parse(fs.readFileSync('src/data/catalogue/v740bu-2.json', 'utf8'))

test('catalogue : modèles conformes aux règles commerciales', () => {
    for (const m of modeles) expect(controlerRegles(m), m.reference).toEqual([])
})

test('catalogue : écarts aux règles détectés', () => {
    const modifie = (f) => { const m = structuredClone(v740); f(m); return controlerRegles(m) }
    expect(modifie((m) => m.choix.memoire.valeurs.push({ id: '1x8', code: '1X8', libelle: '8 Go DDR5 (1 × 8 Go)' }))).toContain('mémoire de moins de 16 Go : 8 Go DDR5 (1 × 8 Go)')
    expect(modifie((m) => m.choix.wifi.valeurs.push({ id: 'w6', code: 'W6', libelle: 'Wi-Fi 6 2x2 et Bluetooth' }))).toContain('Wi-Fi non autorisé : Wi-Fi 6 2x2 et Bluetooth')
    expect(modifie((m) => m.choix.wifi.valeurs.push({ id: 'ax', code: 'AX', libelle: 'Wi-Fi 6E Intel AX210' }))).toContain('Wi-Fi non autorisé : Wi-Fi 6E Intel AX210')
    expect(modifie((m) => m.choix.webcam.valeurs.push({ id: 'c1', code: 'C1', libelle: 'Webcam 1 Mpx HD', details: { obturateur: 'Non' } }))).toContain('webcam de moins de 2 Mpx : Webcam 1 Mpx HD')
    expect(modifie((m) => { m.sections[8].lignes[0].option = 'f' })).toContain('puce TPM 2.0 absente ou en option')
    expect(modifie((m) => m.sections[7].lignes.push({ libelle: 'Batterie', valeur: 'Lithium-ion 40 Wh' }))).toContain('une seule batterie, sans choix ni option')
    expect(modifie((m) => { m.nom = 'MSB V740BU\u20132' })).toContain('tiret demi-cadratin ou cadratin')
    expect(modifie((m) => { delete m.choix.processeur.valeurs[0].details })).toContain('précision « frequence » absente pour « processeur »')
})

test('catalogue : adresse, code de configuration et valeurs dépendantes', () => {
    const config = lireConfiguration(v740, new URLSearchParams('m=v740bu-2&p=r7&r=2x16&s=1t&w=w7&c=c5&o=dk'))
    expect(ecrireConfiguration('v740bu-2', v740, config)).toBe('m=v740bu-2&p=r7&r=2x16&s=1t&w=w7&c=c5&o=kd')
    expect(codeConfiguration(v740, config)).toBe('R7-2X16-1T-W7-C5-KD')
    expect(codeConfiguration(v740, configurationBase(v740))).toBe('R5-2X8-512-W6E-C2')
    const lignes = ficheConfiguration(v740, config).flatMap((s) => s.lignes)
    expect(lignes.find((l) => l.libelle === 'Processeur').valeur).toBe('AMD Ryzen 7 160 (2,7 GHz, jusqu\'à 4,75 GHz)')
    expect(lignes.find((l) => l.libelle === 'Mémoire vive').valeur).toBe('32 Go DDR5 (2 × 16 Go)')
    expect(lignes.find((l) => l.libelle === 'Obturateur').valeur).toBe('Non')
    expect(lignes.find((l) => l.libelle === 'Reconnaissance faciale')).toBeUndefined()
    expect(lignes.find((l) => l.libelle === 'Clavier').valeur).toBe('Clavier AZERTY français à touches espacées, de format compact, rétroéclairé blanc')
    expect(lignes.find((l) => l.libelle === 'Lecteur d\'empreinte digitale').valeur).toBe('Non')
    // Fiche générale : une ligne « Non » modifiable par option ne montre que la valeur de l'option
    const generale = ficheGenerale(v740).flatMap((s) => s.lignes)
    expect(generale.find((l) => l.libelle === 'Lecteur d\'empreinte digitale')).toEqual({ libelle: 'Lecteur d\'empreinte digitale', valeurs: ['Lecteur d\'empreinte digitale'], etiquette: 'option' })
    expect(generale.find((l) => l.libelle === 'Obturateur').valeurs).toEqual(['Webcam 2 Mpx Full HD : Obturateur physique de la webcam'])
    expect(generale.find((l) => l.libelle === 'Clavier')).toEqual({
        libelle: 'Clavier',
        valeurs: [
            'De série — Clavier AZERTY français à touches espacées, de format compact',
            'Sur commande — Autres dispositions de clavier selon la langue (QWERTY, QWERTZ…)',
            'Option : Clavier rétroéclairé blanc',
        ],
        etiquette: 'option',
    })
})

test('catalogue : espaces insécables à la française', () => {
    expect(typo('Code : 16 Go, 1 920 × 1 200, 12 h 50, ± 5 %')).toBe('Code\u202F: 16\u00A0Go, 1\u202F920\u00A0×\u00A01\u202F200, 12\u00A0h\u00A050, ± 5\u00A0%')
    expect(typo('M.2 2280, Wi-Fi 7 2x2')).toBe('M.2 2280, Wi-Fi 7 2x2')
})
