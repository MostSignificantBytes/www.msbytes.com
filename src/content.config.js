// Contenus du site : fichiers Markdown de src/content/<langue>/ (modifiés par le back-office).
// Le schéma est vérifié au build : un fichier invalide arrête la génération avec un message explicite.
import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { LANGUAGES } from './utils/languages.mjs'
import { controlerRegles } from './utils/catalogue.js'

const TEMPLATES = [
    'index-page', 'product-page', 'about-page', 'blog-page', 'blog-post',
    'contact-page', 'thanks-page', 'tags-page',
]

const pages = defineCollection({
    // Identifiant = chemin du fichier sans extension (ex. « fr/blog/2022-06-15-osi-model »)
    loader: glob({
        pattern: '**/*.md',
        base: './src/content',
        generateId: ({ entry }) => entry.replace(/\.md$/, ''),
    }),
    schema: z.looseObject({
        templateKey: z.enum(TEMPLATES, { error: 'champ « templateKey » absent ou inconnu' }),
        language: z.enum(LANGUAGES, { error: 'champ « language » absent ou inconnu (fr ou en)' }),
        slug: z.string().optional(),
        title: z.string().optional(),
        date: z.coerce.date().optional(),
        tags: z.array(z.string()).optional(),
    }),
})

// Catalogue du matériel : un fichier JSON par modèle dans src/data/catalogue/ (identifiant = nom du fichier,
// adresse /catalogue/<identifiant>/). Un modèle « a-venir » n'a que son identité ; un modèle « complet » a ses
// listes au choix, ses options et ses sections, et doit respecter les règles commerciales (controlerRegles).
const valeur = z.object({
    id: z.string().regex(/^[a-z0-9]+$/),
    code: z.string().regex(/^[A-Z0-9]+$/),
    libelle: z.string(),
    details: z.record(z.string(), z.string()).optional(),
})
const ligne = z.object({
    libelle: z.string(),
    valeur: z.string().optional(), // valeur fixe, ou valeur sans l'option
    choix: z.string().optional(), // liste « au choix »
    precision: z.string().optional(), // détail de la valeur choisie ajouté entre parenthèses (details[precision])
    depend: z.string().optional(), // valeur qui dépend d'un choix (details[champ] de la valeur choisie)
    champ: z.string().optional(),
    option: z.string().optional(), // option qui remplace la valeur
    commande: z.string().optional(), // variante fournie sur commande (fiche générale : « Sur commande — … »)
})
const catalogue = defineCollection({
    loader: glob({ pattern: '*.json', base: './src/data/catalogue' }),
    schema: z.object({
        reference: z.string(),
        nom: z.string(),
        constructeur: z.string(),
        format: z.enum(['portable', 'mini-pc']),
        taille: z.number().nullable(),
        plateforme: z.enum(['AMD', 'Intel']),
        statut: z.enum(['complet', 'a-venir']),
        source: z.object({ fichier: z.string(), version: z.string().optional(), date: z.string().optional() }),
        document: z.object({ version: z.string(), classification: z.string() }).optional(),
        notes: z.array(z.string()).optional(),
        // Photos du carrousel de la fiche (chemin dans src/assets/img et texte de remplacement)
        photos: z.array(z.object({ image: z.string(), alt: z.string() })).optional(),
        // En-tête de la fiche : famille de processeurs et informations clés affichées avec une icône
        apercu: z.object({ processeurs: z.string(), ecran: z.string(), batterie: z.string(), poids: z.string() }).optional(),
        choix: z.record(z.string(), z.object({
            libelle: z.string(),
            param: z.string().regex(/^[a-ln-z]$/, 'paramètre d\'une lettre, autre que m (modèle) et o (options)').refine((p) => p !== 'o'),
            base: z.string(),
            valeurs: z.array(valeur).min(1),
        })).optional(),
        options: z.array(z.object({
            id: z.string().regex(/^[a-z]$/, 'identifiant d\'option : une lettre'),
            code: z.string().regex(/^[A-Z]$/),
            libelle: z.string(),
            valeur: z.string(), // valeur de la ligne quand l'option est retenue
            resume: z.string().optional(), // texte de l'option dans la fiche générale (par défaut : valeur)
        })).optional(),
        sections: z.array(z.object({ titre: z.string(), lignes: z.array(ligne).min(1) })).optional(),
    }).superRefine((modele, ctx) => {
        if (modele.statut !== 'complet') return
        if (!modele.choix || !modele.options || !modele.sections || !modele.document) {
            ctx.addIssue({ code: 'custom', message: 'modèle complet : choix, options, sections et document obligatoires' })
            return
        }
        for (const ecart of controlerRegles(modele)) ctx.addIssue({ code: 'custom', message: `règle commerciale : ${ecart}` })
    }),
})

export const collections = { pages, catalogue }
