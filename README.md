# Site Euliorix — « Du code qui prend vie. »

Site Next.js 16 (App Router) + Tailwind CSS 4, conforme au cahier des charges V1.0.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # version de production
```

## Où modifier quoi

| Je veux changer…                         | Fichier |
|------------------------------------------|---------|
| Textes, prix, services, réalisations, FAQ | `lib/data.ts` |
| Nom / photo du fondateur                  | `lib/data.ts` → `founder` (photo dans `public/fondateur.jpg`) |
| Couleurs, polices, angle coupé            | `app/globals.css` |
| Captures des réalisations                 | `public/realisations/` |
| Logo et favicons                          | `public/logo-euliorix-site.png`, `app/icon.png`, `app/favicon.ico` |

## Formulaire de devis

`app/api/devis/route.ts` : validation, anti-spam (champ piège + délai minimum + limite par IP),
enregistrement dans `data/devis.jsonl` et envoi par e-mail via Resend si `RESEND_API_KEY` est définie
(voir `.env.example`). Sur Vercel, le disque n'est pas persistant : configurez Resend (et idéalement une base de données).

## Reste à compléter (pastilles « À COMPLÉTER » du cahier des charges)

- Nom et photo du fondateur, histoire sincère (page À propos)
- Ville, liens des réseaux sociaux (`site` dans `lib/data.ts`)
- Accord écrit de chaque client + adresse de chaque site réalisé (`projects[].url`)
- Validation des tarifs des « autres prestations »
- Mentions légales : forme juridique, RCCM/NIU, responsable de publication
- Mesure d'audience : à brancher après consentement (événement `euliorix-consent`)
