// Tout le contenu éditable du site est réuni ici.
// Modifier un texte, un prix ou une réalisation = modifier ce fichier.

export const site = {
  name: "Euliorix",
  url: "https://euliorix.com",
  tagline: "Du code qui prend vie.",
  description:
    "Euliorix conçoit et développe vos sites web, applications web et mobiles : fiables, clairs et utiles. Prix affichés, délais tenus, sans jargon.",
  // Appels
  phone: "+237 651 555 403",
  phoneRaw: "237651555403",
  // WhatsApp uniquement
  whatsapp: "+237 690 984 289",
  whatsappRaw: "237690984289",
  email: "contact@euliorix.com",
  // À COMPLÉTER : ville
  city: "Cameroun",
  hours: "Réponse sous 24 h ouvrées, du lundi au samedi",
  whatsappMessage: "Bonjour Euliorix, j'ai un projet dont j'aimerais vous parler.",
  // Profils officiels : affichés dans le pied de page et repris dans « sameAs » (données structurées).
  socials: [
    { label: "Facebook", href: "https://www.facebook.com/euliorix/" },
    { label: "Instagram", href: "https://www.instagram.com/euliorix/" },
    { label: "TikTok", href: "https://www.tiktok.com/@euliorix" },
    { label: "YouTube", href: "https://www.youtube.com/@Euliorix" },
    { label: "LinkedIn", href: "https://www.linkedin.com/company/euliorix" },
  ] as { label: string; href: string }[],
};

export const whatsappUrl = (msg = site.whatsappMessage) =>
  `https://wa.me/${site.whatsappRaw}?text=${encodeURIComponent(msg)}`;

export const nav = [
  { href: "/services", label: "Services" },
  { href: "/offres", label: "Offres et tarifs" },
  { href: "/realisations", label: "Réalisations" },
  { href: "/a-propos", label: "À propos" },
];

// Accès à l'espace client : bouton « Se connecter » dans l'en-tête, avant « Contact et devis ».
export const clientSpace = { href: "/espace-client", label: "Espace client" };

export type IconName =
  | "analyse"
  | "web"
  | "immersif"
  | "mobile"
  | "design"
  | "securite"
  | "communication"
  | "camera"
  | "precision"
  | "transparence"
  | "creativite"
  | "fiabilite";

export const services: {
  slug: string;
  icon: IconName;
  tag: string;
  title: string;
  short: string;
  what: string;
  forWho: string;
  benefits: string[];
  example?: string;
}[] = [
  {
    slug: "analyse-conception",
    icon: "analyse",
    tag: "Analyse",
    title: "Analyse et conception de projets logiciels",
    short: "Nous transformons votre idée en un plan précis, avant le début du développement.",
    what:
      "Nous analysons votre besoin, posons les questions essentielles et rédigeons un cahier des charges accompagné de maquettes. Vous savez précisément ce qui sera réalisé, à quel coût et dans quel délai.",
    forWho: "Les porteurs de projet qui souhaitent structurer leur idée, et les entreprises qui veulent cadrer un projet avant de l'engager.",
    benefits: [
      "Un cahier des charges clair et accessible",
      "Des maquettes pour visualiser le produit avant sa réalisation",
      "Un budget et un calendrier réalistes",
      "Des risques identifiés et maîtrisés dès le départ",
    ],
  },
  {
    slug: "sites-web",
    icon: "web",
    tag: "Web",
    title: "Conception de sites web",
    short: "Sites vitrines, sites dynamiques et boutiques en ligne, rapides et optimisés pour Google.",
    what:
      "Nous créons des sites modernes qui présentent votre activité avec clarté, inspirent confiance et convertissent vos visiteurs en clients. Chaque site s'adapte au téléphone, à la tablette et à l'ordinateur.",
    forWho: "Les entrepreneurs, PME, artisans, auteurs et marques qui souhaitent une présence en ligne professionnelle.",
    benefits: [
      "Un design à vos couleurs, pensé pour vos clients",
      "Un site rapide, même sur une connexion mobile",
      "Un référencement naturel optimisé dès la conception",
      "Un espace d'administration pour modifier vos contenus",
    ],
    example: "Placo Pro 237 : un site vitrine qui met en avant le savoir-faire d'une entreprise du bâtiment.",
  },
  {
    slug: "sites-immersifs",
    icon: "immersif",
    tag: "Immersif",
    title: "Conception de sites immersifs",
    short: "Des sites en 3D et animés, qui font vivre votre univers à vos visiteurs. Prix sur devis.",
    what:
      "Nous créons des sites où le visiteur entre dans votre univers : objets et décors en 3D, animations qui avancent quand on fait défiler la page, visites virtuelles, sons et effets de profondeur. Le prix dépend du nombre de scènes et du niveau d'animation : après un premier échange, nous vous remettons un devis détaillé, gratuit et sans engagement.",
    forWho: "Les marques, artistes, hôtels, agences immobilières, musées et événements qui veulent marquer les esprits et se distinguer d'un site classique.",
    benefits: [
      "Un scénario et des maquettes validés avec vous avant la réalisation",
      "Des scènes en 3D et des animations créées pour votre marque",
      "Une version allégée pour les téléphones et les connexions lentes",
      "Des textes lisibles par Google, malgré les effets visuels",
      "Un devis détaillé et gratuit, sans engagement",
    ],
  },
  {
    slug: "applications",
    icon: "mobile",
    tag: "Mobile",
    title: "Conception d'applications web et mobiles",
    short: "Des applications sur mesure, de la conception jusqu'à la publication sur les stores.",
    what:
      "Nous concevons et développons des applications web et mobiles (Android et iOS) adaptées à votre métier : gestion, réservation, vente, suivi d'activité. Nous prenons en charge l'ensemble du projet, jusqu'à la mise en ligne.",
    forWho: "Les startups qui lancent un nouveau produit, et les entreprises qui souhaitent digitaliser leurs processus.",
    benefits: [
      "Une application stable, testée et documentée",
      "Une interface simple, pensée pour vos utilisateurs",
      "Une publication sur Google Play et l'App Store",
      "Un accompagnement après la livraison",
    ],
  },
  {
    slug: "design-graphique",
    icon: "design",
    tag: "Design",
    title: "Design graphique",
    short: "Logo, identité visuelle et supports de communication qui renforcent la crédibilité de votre marque.",
    what:
      "Nous créons votre logo, votre charte graphique et vos supports de communication (cartes de visite, flyers, visuels pour les réseaux sociaux), avec une identité cohérente partout.",
    forWho: "Les marques qui se lancent ou qui souhaitent moderniser leur image.",
    benefits: [
      "Un logo unique et facilement identifiable",
      "Une charte graphique simple à appliquer",
      "Des fichiers prêts pour le web et l'impression",
    ],
  },
  {
    slug: "securisation",
    icon: "securite",
    tag: "Sécurité",
    title: "Sécurisation des applications",
    short: "Nous identifions les failles de vos applications et les corrigeons avant qu'elles ne soient exploitées.",
    what:
      "Nous auditons votre site ou votre application, identifions les failles de sécurité, les corrigeons et vous remettons des recommandations claires pour rester protégé dans le temps.",
    forWho: "Les entreprises qui manipulent des données clients, des paiements ou des informations sensibles.",
    benefits: [
      "Un rapport d'audit clair et détaillé",
      "La correction des failles identifiées",
      "Des recommandations concrètes pour la suite",
    ],
  },
  {
    slug: "communication-digitale",
    icon: "communication",
    tag: "Communication",
    title: "Communication digitale",
    short: "Une présence régulière et professionnelle sur vos réseaux sociaux.",
    what:
      "Nous créons et animons vos pages sur les réseaux sociaux : calendrier éditorial, visuels, rédaction des publications et analyse mensuelle des résultats.",
    forWho: "Les entreprises qui souhaitent gagner en visibilité en ligne tout en restant concentrées sur leur activité.",
    benefits: [
      "Un calendrier de publications structuré",
      "Des visuels cohérents avec votre identité",
      "Un bilan mensuel clair et chiffré",
    ],
  },
  {
    slug: "videosurveillance",
    icon: "camera",
    tag: "Vidéosurveillance",
    title: "Installation de caméras de surveillance",
    short: "Des caméras installées et configurées par nos soins, consultables à distance depuis votre téléphone. Visite technique gratuite, prix sur devis.",
    what:
      "Après une visite technique gratuite de vos locaux, nous définissons le nombre et l'emplacement des caméras, puis nous installons et configurons l'ensemble : caméras intérieures et extérieures, enregistreur, stockage des images et accès à distance sécurisé. Le prix dépend de votre installation : nous vous remettons un devis détaillé après la visite, sans engagement. Nous vous formons à l'utilisation du système avant de clôturer l'intervention.",
    forWho: "Les commerces, entreprises, entrepôts, établissements scolaires et de santé, ainsi que les particuliers qui souhaitent protéger leurs locaux et leurs biens.",
    benefits: [
      "Une visite technique gratuite et un devis détaillé, sans engagement",
      "Un plan d'implantation adapté à vos locaux",
      "Les images en direct et en différé, sur téléphone et ordinateur",
      "Un accès protégé : mots de passe personnalisés et mises à jour appliquées",
      "Une prise en main expliquée et une assistance après l'installation",
    ],
  },
];

export const values: { icon: IconName; title: string; text: string; story: string }[] = [
  {
    icon: "precision",
    title: "Précision",
    text: "Un code propre, testé, documenté. Chaque détail compte.",
    story: "Avant chaque livraison, nous testons le site sur téléphone, tablette et ordinateur, page par page.",
  },
  {
    icon: "transparence",
    title: "Transparence",
    text: "Des étapes claires, des délais tenus, des échanges sans jargon.",
    story: "Nos prix sont affichés sur ce site : vous savez combien coûte votre projet avant de nous écrire.",
  },
  {
    icon: "creativite",
    title: "Créativité",
    text: "Des interfaces pensées pour l'utilisateur, pas seulement fonctionnelles.",
    story: "Chaque site que nous réalisons a sa propre identité : un site d'auteure ne ressemble pas à une boutique en ligne.",
  },
  {
    icon: "fiabilite",
    title: "Fiabilité",
    text: "Des applications stables, sécurisées et maintenues dans le temps.",
    story: "Après la mise en ligne, nous restons disponibles : mises à jour, sauvegardes et assistance.",
  },
];

export const steps = [
  { title: "On vous écoute", text: "Un appel ou un message WhatsApp pour comprendre votre activité, vos clients et votre budget. Vous repartez déjà avec des conseils." },
  { title: "On conçoit", text: "Nous dessinons les maquettes de vos pages. Vous les voyez, vous les commentez, nous ajustons." },
  { title: "On développe", text: "Nous construisons votre site ou votre application, et vous montrons l'avancement à chaque étape importante." },
  { title: "On lance et on vous accompagne", text: "Mise en ligne, petite formation pour être autonome, et un mois d'assistance pour répondre à vos questions." },
];

export const offers = [
  {
    name: "One Page",
    tone: "lavande" as const,
    price: 80000,
    delay: "~ 5 à 7 jours",
    pitch: "Un site d'une seule page, idéal pour se présenter vite et bien.",
    features: [
      "1 page défilante (5 à 7 sections)",
      "Design aux couleurs de votre marque",
      "Adapté mobile, tablette, ordinateur",
      "Formulaire de contact + bouton WhatsApp",
      "Référencement de base (Google)",
      "Mise en ligne incluse",
    ],
    featured: false,
  },
  {
    name: "Site dynamique",
    tone: "violet" as const,
    price: 120000,
    delay: "~ 2 à 3 semaines",
    pitch: "Un site complet que vous pouvez modifier vous-même.",
    features: [
      "Jusqu'à 8 pages",
      "Espace d'administration pour modifier vos textes et images",
      "Blog ou actualités",
      "Formulaire de devis avec envoi par e-mail",
      "Référencement soigné + statistiques de visites",
      "Mise en ligne + 1 mois de suivi offert",
    ],
    featured: true,
  },
  {
    name: "E-commerce",
    tone: "nuit" as const,
    price: 350000,
    delay: "~ 4 à 6 semaines",
    pitch: "Une boutique en ligne pour vendre vos produits 24h/24.",
    features: [
      "Catalogue de produits, panier, commandes",
      "Paiement Mobile Money et carte bancaire",
      "Tableau de bord de gestion des ventes",
      "Suivi des commandes par e-mail",
      "Référencement + statistiques",
      "Formation à la prise en main (1 h)",
    ],
    featured: false,
  },
];

/** Couleur de la carte : lavande (clair), violet, nuit (foncé) ou spark (orange). */
export type Tone = "lavande" | "violet" | "nuit" | "spark";
export type Offer = { name: string; price: number; from?: boolean; delay: string; pitch: string; features: string[]; featured: boolean; tone?: Tone };

// Offres par secteur d'activité, affichées sous les trois formules.
export const sectorGroups: { id: "metier" | "gestion"; tag: string; title: string; intro: string; offers: Offer[] }[] = [
  {
    id: "metier",
    tag: "Sites métier",
    title: "Un site pensé pour votre activité",
    intro: "Des sites prêts pour votre secteur : réservations, paiements et rappels sont déjà prévus. Prix fixe, comme nos formules.",
    offers: [
      {
        name: "Restaurant",
        tone: "spark" as const,
        price: 150000,
        delay: "~ 2 à 3 semaines",
        pitch: "Votre menu en ligne et la réservation de table en quelques clics.",
        features: [
          "Menu en ligne avec photos et prix",
          "Réservation de table en ligne",
          "Commande à emporter par WhatsApp",
          "Horaires, plan d'accès et avis clients",
          "Espace d'administration pour modifier le menu",
          "Mise en ligne + 1 mois de suivi offert",
        ],
        featured: false,
      },
      {
        name: "Site institutionnel",
        tone: "violet" as const,
        price: 250000,
        delay: "~ 3 à 4 semaines",
        pitch: "Pour les entreprises, associations, ONG et administrations.",
        features: [
          "Jusqu'à 12 pages",
          "Actualités, communiqués et agenda",
          "Documents à télécharger (rapports, appels d'offres)",
          "Présentation de l'équipe et de l'organisation",
          "Version française et anglaise",
          "Espace d'administration + formation (1 h)",
        ],
        featured: false,
      },
      {
        name: "Réservation en ligne",
        tone: "lavande" as const,
        price: 250000,
        delay: "~ 3 à 4 semaines",
        pitch: "Salons, salles, consultations : vos clients réservent seuls, 24h/24.",
        features: [
          "Agenda des disponibilités en temps réel",
          "Prise de rendez-vous en ligne",
          "Rappels automatiques par e-mail et WhatsApp",
          "Acompte payé par Mobile Money",
          "Tableau de bord des réservations",
          "Formation à la prise en main (1 h)",
        ],
        featured: false,
      },
      {
        name: "Hôtel",
        tone: "nuit" as const,
        price: 300000,
        delay: "~ 3 à 4 semaines",
        pitch: "Vos chambres en ligne et des réservations sans commission.",
        features: [
          "Présentation des chambres, photos et tarifs",
          "Réservation avec choix des dates",
          "Paiement Mobile Money et carte bancaire",
          "Confirmation automatique par e-mail et WhatsApp",
          "Tableau de bord des réservations et du taux d'occupation",
          "Version française et anglaise",
        ],
        featured: false,
      },
      {
        name: "Agence de voyage",
        tone: "violet" as const,
        price: 400000,
        delay: "~ 4 à 6 semaines",
        pitch: "Vente de billets de bus en ligne pour vos lignes au Cameroun et en Afrique.",
        features: [
          "Lignes, horaires et prix des trajets",
          "Disponibilité des places en temps réel",
          "Choix du bus et de la place à la réservation",
          "Paiement Mobile Money et carte bancaire",
          "Billet électronique avec QR code, contrôlé à l'embarquement",
          "Rappel par SMS et WhatsApp 30 min avant le départ",
          "Gestion des bagages et des colis",
          "Tableau de bord : remplissage, recettes par ligne et par agence",
        ],
        featured: false,
      },
    ],
  },
  {
    id: "gestion",
    tag: "Applications de gestion",
    title: "Des logiciels pour gérer votre structure",
    intro: "Chaque structure a ses habitudes : le prix final est fixé après une analyse gratuite de votre besoin.",
    offers: [
      {
        name: "Gestion de pressing",
        tone: "violet" as const,
        price: 300000,
        from: true,
        delay: "~ 3 à 5 semaines",
        pitch: "Chaque article est suivi avec précision, du dépôt jusqu'au retrait.",
        features: [
          "Enregistrement des dépôts et tickets imprimés",
          "Suivi de chaque vêtement (lavage, repassage, prêt)",
          "Message SMS ou WhatsApp « votre linge est prêt »",
          "Caisse, avances et reste à payer",
          "Statistiques de chiffre d'affaires",
        ],
        featured: false,
      },
      {
        name: "Gestion scolaire",
        tone: "nuit" as const,
        price: 750000,
        from: true,
        delay: "~ 6 à 8 semaines",
        pitch: "Élèves, notes, bulletins et frais de scolarité au même endroit.",
        features: [
          "Inscriptions, classes et dossiers des élèves",
          "Saisie des notes et bulletins automatiques",
          "Suivi des frais de scolarité et relances",
          "Emplois du temps et absences",
          "Espace parents (notes, paiements, annonces)",
        ],
        featured: false,
      },
      {
        name: "Comptabilité",
        tone: "spark" as const,
        price: 900000,
        from: true,
        delay: "~ 6 à 10 semaines",
        pitch: "Une comptabilité conforme au SYSCOHADA, tenue au jour le jour.",
        features: [
          "Plan comptable SYSCOHADA",
          "Journaux, grand livre et balance",
          "Factures, devis et suivi des paiements",
          "Déclarations de TVA",
          "Bilan et compte de résultat",
        ],
        featured: false,
      },
      {
        name: "Gestion hospitalière",
        tone: "violet" as const,
        price: 1200000,
        from: true,
        delay: "~ 8 à 12 semaines",
        pitch: "Pour les hôpitaux, cliniques et centres de santé.",
        features: [
          "Dossiers patients et historique des consultations",
          "Rendez-vous et file d'attente",
          "Facturation, caisse et prise en charge des assurances",
          "Pharmacie et gestion du stock",
          "Accès par rôle (accueil, médecins, caisse, direction)",
        ],
        featured: false,
      },
    ],
  },
];

// Tableau comparatif : [One Page, Site dynamique, E-commerce]
export const comparison: { label: string; values: (boolean | string)[] }[] = [
  { label: "Nombre de pages", values: ["1 (5 à 7 sections)", "Jusqu'à 8", "Catalogue complet"] },
  { label: "Adapté mobile, tablette, ordinateur", values: [true, true, true] },
  { label: "Design aux couleurs de votre marque", values: [true, true, true] },
  { label: "Formulaire de contact + WhatsApp", values: [true, true, true] },
  { label: "Référencement Google", values: ["De base", "Soigné", "Soigné"] },
  { label: "Espace d'administration", values: [false, true, true] },
  { label: "Blog ou actualités", values: [false, true, "En option"] },
  { label: "Statistiques de visites", values: [false, true, true] },
  { label: "Panier et paiement en ligne", values: [false, false, true] },
  { label: "Mobile Money et carte bancaire", values: [false, false, true] },
  { label: "Formation à la prise en main", values: [false, false, "1 h"] },
  { label: "Suivi après mise en ligne", values: [false, "1 mois offert", false] },
  { label: "Délai de livraison", values: ["5 à 7 jours", "2 à 3 semaines", "4 à 6 semaines"] },
];

// PROPOSITIONS À VALIDER
export const otherServices = [
  { name: "Analyse et conception d'un projet logiciel", content: "Écoute du besoin, cahier des charges, maquettes", price: "à partir de 40 000 FCFA" },
  { name: "Conception de sites immersifs", content: "Scènes en 3D, animations au défilement, visites virtuelles", price: "Sur devis" },
  { name: "Application web sur mesure", content: "Conception et développement selon votre besoin", price: "à partir de 500 000 FCFA" },
  { name: "Application mobile (Android et iOS)", content: "Conception, développement et publication", price: "à partir de 600 000 FCFA" },
  { name: "Design graphique", content: "Logo, identité visuelle, supports de communication", price: "à partir de 50 000 FCFA" },
  { name: "Sécurisation d'une application", content: "Audit, correction des failles, recommandations", price: "à partir de 75 000 FCFA" },
  { name: "Communication digitale", content: "Création et animation de vos réseaux sociaux", price: "60 000 FCFA / mois" },
  { name: "Maintenance et hébergement", content: "Mises à jour, sauvegardes, assistance", price: "10 000 FCFA / mois" },
  { name: "Installation de caméras de surveillance", content: "Visite technique gratuite, puis fourniture, pose, configuration et accès à distance", price: "Sur devis" },
];

export const payment = [
  "50 % à la commande, le solde à la livraison.",
  "Paiement par Orange Money, MTN MoMo, virement ou espèces. Vous pouvez payer en plusieurs fois.",
  "Deux séries de modifications incluses.",
];

export const goodToKnow = [
  "Prix en FCFA, valables 30 jours.",
  "Le nom de domaine (adresse du site) est à votre charge, nous vous aidons à l'acheter.",
  "Un projet particulier ? Nous établissons un devis gratuit.",
];

export const faq = [
  {
    q: "Combien de temps faut-il pour créer mon site ?",
    a: "Cela dépend de la formule : environ 5 à 7 jours pour un One Page, 2 à 3 semaines pour un site dynamique, 4 à 6 semaines pour une boutique en ligne. Le délai dépend aussi de la rapidité avec laquelle vous nous transmettez vos textes et photos.",
  },
  {
    q: "Est-ce que je pourrai modifier mon site moi-même ?",
    a: "Oui, avec les formules Site dynamique et E-commerce : vous disposez d'un espace d'administration simple pour changer vos textes, images et produits, sans toucher au code. Nous vous montrons comment faire.",
  },
  {
    q: "Le nom de domaine et l'hébergement sont-ils inclus ?",
    a: "La mise en ligne est incluse. Le nom de domaine (par exemple monentreprise.com) reste à votre charge, car il vous appartient : nous vous aidons à l'acheter. L'hébergement et la maintenance continus sont proposés à 10 000 FCFA / mois.",
  },
  {
    q: "Comment se passe le paiement ?",
    a: "50 % à la commande, le solde à la livraison. Vous payez par Orange Money ou MTN MoMo directement depuis votre espace client, ou en espèces et par virement. Chaque paiement vous donne un reçu avec le solde restant.",
  },
  {
    q: "Et si je ne suis pas satisfait du résultat ?",
    a: "Deux séries de modifications sont incluses dans chaque formule. Et comme vous validez les maquettes avant le développement, vous savez à quoi ressemblera votre site avant qu'il soit construit.",
  },
  {
    q: "Mon projet ne rentre dans aucune formule. Que faire ?",
    a: "Écrivez-nous ! Nous établissons un devis gratuit et sur mesure pour chaque projet particulier.",
  },
];

export type ProjectType = "Site vitrine" | "Site personnel" | "Boutique en ligne" | "Site d'agence";

// À COMPLÉTER : accord écrit de chaque client + adresse exacte des sites
export const projects: {
  slug: string;
  name: string;
  kind: string;
  types: ProjectType[];
  image: string;
  summary: string;
  url?: string;
}[] = [
  {
    slug: "danielle-eyango",
    name: "Danielle Eyango",
    kind: "Site d'auteure",
    types: ["Site personnel"],
    image: "/realisations/danielle-eyango.png",
    summary: "Le site d'une auteure : ses livres, ses récits, ses événements et sa presse, dans une ambiance qui lui ressemble.",
    url: "https://botilinguibwadanielleeyango.com",
  },
  {
    slug: "monique-ngo-mayag",
    name: "Monique Ngo Mayag",
    kind: "Site personnel et boutique",
    types: ["Site personnel", "Boutique en ligne"],
    image: "/realisations/monique-ngo-mayag.png",
    summary: "Un site personnel relié à une boutique : présenter son parcours et vendre en ligne au même endroit.",
  },
  {
    slug: "placo-pro-237",
    name: "Placo Pro 237",
    kind: "Site vitrine",
    types: ["Site vitrine"],
    image: "/realisations/placo-pro-237.png",
    summary: "Un site vitrine clair pour une entreprise de plâtrerie et de décoration intérieure, qui met en avant ses réalisations et facilite la demande de devis.",
    url: "https://placopro237.com",
  },
  {
    slug: "aelora",
    name: "Aelora",
    kind: "Boutique en ligne",
    types: ["Boutique en ligne"],
    image: "/realisations/aelora.png",
    summary: "Une boutique en ligne de soins de la peau : catalogue, fiches produits soignées et parcours d'achat simple.",
  },
  {
    slug: "reolys-creative",
    name: "Réolys Creative",
    kind: "Site d'agence",
    types: ["Site d'agence"],
    image: "/realisations/reolys-creative.png",
    summary: "Le site d'une agence de création : une vitrine moderne qui présente son offre et inspire confiance dès le premier écran.",
    url: "https://reolyscreative.net",
  },
];

export const projectTypes = ["Site web vitrine", "Site dynamique", "Boutique en ligne", "Site métier (restaurant, hôtel, agence…)", "Application de gestion (école, hôpital, pressing…)", "Site immersif (3D, animations)", "Application web", "Application mobile", "Design graphique", "Sécurisation", "Communication digitale", "Vidéosurveillance (caméras)", "Autre / je ne sais pas encore"];
export const budgets = ["Moins de 100 000 FCFA", "100 000 à 250 000 FCFA", "250 000 à 500 000 FCFA", "500 000 à 1 000 000 FCFA", "Plus de 1 000 000 FCFA", "Je ne sais pas encore"];
export const delays = ["Dès que possible", "Dans le mois", "D'ici 2 à 3 mois", "Pas de date précise"];

export const formatPrice = (n: number) => new Intl.NumberFormat("fr-FR").format(n).replace(/ | /g, " ");

// À COMPLÉTER : nom du fondateur
export const founder = {
  name: "Franck MENOUNGA",
  role: "Founder & CEO | Engineer",
  photo: "/fondateur.jpg" as string,
  message: [
    "Quand j'ai lancé Euliorix, je voulais une chose simple : que chaque entrepreneur puisse avoir un site ou une application dont il est fier, sans se sentir perdu face au jargon technique.",
    "Alors nous travaillons comme j'aimerais qu'on travaille pour moi : on vous écoute vraiment, on vous dit le prix avant de commencer, et on reste là après la mise en ligne.",
  ],
};

export const commitments = [
  { title: "Le prix, avant de commencer", text: "Nos tarifs sont affichés et votre devis est fixé avant le premier jour de travail. Aucune ligne surprise sur la facture." },
  { title: "Un seul interlocuteur", text: "La même personne suit votre projet du premier appel à la mise en ligne. Vous savez toujours à qui parler." },
  { title: "Vous validez chaque étape", text: "Maquettes, développement, contenus : rien n'avance sans votre accord. Deux séries de modifications sont incluses." },
  { title: "Votre site vous appartient", text: "Code source, fichiers, accès : tout vous est remis à la livraison, avec un guide en langage simple." },
];

export const stats = [
  { value: "5", label: "sites livrés et en ligne" },
  { value: String(services.length), label: "domaines d'intervention" }, // suit automatiquement la liste des services
  { value: "24 h", label: "pour vous répondre" },
  { value: "1 mois", label: "d'assistance après la livraison" },
];
