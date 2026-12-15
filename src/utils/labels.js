// Textes fixes de l'interface, par langue (hors contenus gérés par le back-office).
export default {
    fr: {
        tagHeader: (count, tag) => `${count} article${count > 1 ? 's' : ''} avec le tag « ${tag} »`,
        allTags: 'Voir tous les tags',
        tags: 'Tags',
        // Titre et description des pages pour les moteurs de recherche
        blog: 'Blog MSB',
        tagTitle: (tag) => `Articles sur « ${tag} » | Blog MSB`,
        tagDescription: (tag) => `Les articles du blog de MSB sur « ${tag} ».`,
    },
    en: {
        tagHeader: (count, tag) => `${count} post${count === 1 ? '' : 's'} tagged with “${tag}”`,
        allTags: 'Browse all tags',
        tags: 'Tags',
        blog: 'MSB blog',
        tagTitle: (tag) => `Posts about “${tag}” | MSB blog`,
        tagDescription: (tag) => `MSB blog posts about “${tag}”.`,
    },
}
