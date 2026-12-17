// Menus de navigation et pied de page, par langue.
export default [
    {
        language: 'en',
        path: '/en/',
        nav: [
            { href: '/en/', title: 'Homepage' },
            { href: '/en/activities/', title: 'Activities' },
            { href: '/en/about/', title: 'About us' },
            { href: '/en/story/', title: 'Our story' },
            { href: '/en/blog/', title: 'Latest stories' },
            { href: '/en/contact/', title: 'Contact' },
        ],
        legal: { href: '/en/legal/', title: 'Legal notice and privacy' },
        logo: 'MSB EN',
    },
    {
        language: 'fr',
        path: '/',
        nav: [
            { href: '/', title: 'Page d\'accueil' },
            { href: '/activities/', title: 'Activités' },
            { href: '/about/', title: 'À propos de nous' },
            { href: '/story/', title: 'Notre histoire' },
            { href: '/blog/', title: 'Dernières nouvelles' },
            // Provisoire : pages en français uniquement, placées avant « Contact »
            { href: '/catalogue/', title: 'Catalogue' },
            { href: '/configurateur/', title: 'Configurateur' },
            { href: '/contact/', title: 'Contact' },
        ],
        legal: { href: '/legal/', title: 'Mentions légales et confidentialité' },
        logo: 'MSB FR',
    },
]
