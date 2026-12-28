// Référencement : données structurées schema.org (lues par Google, Bing et les moteurs IA).
import { faq, founder, offers, projects, sectorGroups, services, site, type Offer } from "./data";

const ORG = `${site.url}/#organisation`;
const WEBSITE = `${site.url}/#site`;

export const keywords = [
  "Euliorix",
  "création de site web Cameroun",
  "agence web Cameroun",
  "développeur web Douala",
  "développeur web Yaoundé",
  "site internet professionnel",
  "site vitrine",
  "site e-commerce",
  "boutique en ligne",
  "application mobile",
  "application web",
  "logiciel de gestion d'école",
  "logiciel de gestion hospitalière",
  "logiciel de pressing",
  "logiciel de comptabilité",
  "site pour restaurant",
  "site pour hôtel",
  "réservation en ligne",
  "agence de voyage en ligne",
  "paiement Orange Money MTN MoMo",
  "design graphique",
  "communication digitale",
  "installation de caméras de surveillance",
  "conception de sites immersifs en 3D",
  "vidéosurveillance",
];

const allOffers: Offer[] = [...offers, ...sectorGroups.flatMap((g) => g.offers)];

/** Graphe principal : l'entreprise, le site et son catalogue. Présent sur toutes les pages. */
export function siteGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG,
        name: site.name,
        alternateName: "Euliorix Ingénierie logicielle",
        slogan: site.tagline,
        description: site.description,
        url: site.url,
        email: site.email,
        telephone: site.phone,
        logo: { "@type": "ImageObject", url: `${site.url}/favicon-512.png`, width: 512, height: 512 },
        image: `${site.url}/opengraph-image`,
        address: { "@type": "PostalAddress", addressCountry: "CM" },
        areaServed: [{ "@type": "Country", name: "Cameroun" }, { "@type": "Place", name: "Afrique centrale" }],
        knowsLanguage: ["fr", "en"],
        currenciesAccepted: "XAF",
        paymentAccepted: "Espèces, Orange Money, MTN Mobile Money, Virement",
        priceRange: "80 000 – 1 200 000 FCFA",
        founder: { "@type": "Person", name: founder.name, jobTitle: founder.role, image: `${site.url}${founder.photo}` },
        contactPoint: [
          { "@type": "ContactPoint", contactType: "customer service", telephone: site.phone, email: site.email, availableLanguage: ["French", "English"] },
          { "@type": "ContactPoint", contactType: "sales", telephone: site.whatsapp, url: `https://wa.me/${site.whatsappRaw}`, availableLanguage: ["French"] },
        ],
        sameAs: site.socials.map((s) => s.href),
        knowsAbout: services.map((s) => s.title),
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Offres et tarifs Euliorix",
          itemListElement: allOffers.map((o) => ({
            "@type": "Offer",
            name: o.name,
            description: o.pitch,
            url: `${site.url}/offres`,
            priceCurrency: "XAF",
            ...(o.from
              ? { priceSpecification: { "@type": "PriceSpecification", minPrice: o.price, priceCurrency: "XAF" } }
              : { price: o.price }),
            seller: { "@id": ORG },
          })),
        },
      },
      {
        // L'agence en tant qu'entreprise de services (sous-type de LocalBusiness), rattachée à l'organisation.
        "@type": "ProfessionalService",
        "@id": `${site.url}/#agence`,
        name: site.name,
        description: site.description,
        url: site.url,
        email: site.email,
        telephone: site.phone,
        image: `${site.url}/opengraph-image`,
        logo: `${site.url}/favicon-512.png`,
        address: { "@type": "PostalAddress", addressCountry: "CM" },
        areaServed: { "@type": "Country", name: "Cameroun" },
        priceRange: "80 000 – 1 200 000 FCFA",
        currenciesAccepted: "XAF",
        paymentAccepted: "Espèces, Orange Money, MTN Mobile Money, Virement",
        parentOrganization: { "@id": ORG },
        sameAs: site.socials.map((s) => s.href),
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE,
        url: site.url,
        name: site.name,
        description: site.description,
        inLanguage: "fr-FR",
        publisher: { "@id": ORG },
      },
    ],
  };
}

/** Fil d'Ariane d'une page, affiché par Google sous le titre du résultat. */
export function breadcrumb(name: string, path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: site.url },
      { "@type": "ListItem", position: 2, name, item: `${site.url}${path}` },
    ],
  };
}

/** Page web décrite précisément (type, titre, description), rattachée au site. */
export function webPage(type: string, name: string, path: string, description: string, extra: Record<string, unknown> = {}) {
  return {
    "@context": "https://schema.org",
    "@type": type,
    "@id": `${site.url}${path}#page`,
    url: `${site.url}${path}`,
    name,
    description,
    inLanguage: "fr-FR",
    isPartOf: { "@id": WEBSITE },
    about: { "@id": ORG },
    ...extra,
  };
}

export const servicesLd = () => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Services Euliorix",
  itemListElement: services.map((s, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": "Service",
      "@id": `${site.url}/services#${s.slug}`,
      name: s.title,
      description: s.short,
      serviceType: s.tag,
      provider: { "@id": ORG },
      areaServed: { "@type": "Country", name: "Cameroun" },
      url: `${site.url}/services#${s.slug}`,
    },
  })),
});

export const projectsLd = () => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Réalisations Euliorix",
  itemListElement: projects.map((p, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": "CreativeWork",
      name: p.name,
      genre: p.kind,
      description: p.summary,
      image: `${site.url}${p.image}`,
      ...(p.url ? { url: p.url } : {}),
      creator: { "@id": ORG },
    },
  })),
});

export const faqLd = () => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});
