import Head from "next/head";
import { Seo } from "@/components/pwa/Seo";
import Link from "next/link";
import { amazonNotice } from "@/lib/secret-santa/shops";

const PARTS: Array<[string, string]> = [
  ["Ce que l'app garde", "Ton adresse e-mail, ton prénom, ta photo si tu en mets une, tes envies avec leurs photos et les groupes auxquels tu participes, avec les questions anonymes et leurs réponses. Pour un échange par la poste, et seulement si tu la donnes, ton adresse postale : elle est effacée 30 jours après l'échange, ou dès que tu la retires ou quittes le groupe. Quand un proche réserve un cadeau sur une liste partagée, l'app garde un code tiré au hasard par son appareil, sans son nom. S'il participe à un cadeau commun, elle garde aussi le prénom et le montant qu'il écrit. Ils sont effacés s'il ne participe plus, si l'envie est supprimée ou si le partage s'arrête. Aucun paiement ne passe par l'app. Si tu ajoutes les anniversaires de tes proches, l'app garde les prénoms et les dates que tu écris, et le lien de leur liste si tu l'ajoutes. Si tu actives les notifications sur ton téléphone, l'app garde l'adresse technique qui permet de le notifier. Quand quelqu'un t'ajoute à un groupe, l'app garde aussi le prénom et l'e-mail saisis pour t'inviter. Tu peux jouer sans compte, avec ton lien personnel : l'app garde alors ton prénom et ce que tu écris, sans e-mail. Quiconque a ce lien peut ouvrir ton paquet et lire les adresses postales que tu y vois, ne le partage pas."],
  ["Qui voit quoi", "Les membres d'un groupe voient ton prénom et ta photo. Seule la personne qui te tire voit tes envies, sauf si tu crées un lien pour les partager : toute personne qui a ce lien voit alors ton prénom et ta liste, sans se connecter, jusqu'à ce que tu arrêtes le partage. Ton anniversaire n'y figure que si tu l'ajoutes toi-même. Tu ne vois pas ce que tes proches y ont réservé. Ceux qui ont le lien peuvent voir qui participe à un cadeau commun, et pour combien. Personne d'autre que toi ne voit les anniversaires que tu ajoutes : tes proches ne sont pas prévenus. L'organisateur voit l'e-mail des participants, mais jamais qui offre à qui. Ton adresse postale n'est montrée qu'à la personne qui te tire : l'organisateur voit seulement s'il manque une adresse. Une question anonyme et sa réponse ne sont lues que par les deux personnes concernées, et l'app ne dit jamais qui l'a posée. Le jour de l'échange, une fois le secret levé, tout le groupe voit qui a gâté qui, avec les mots et les photos de remerciement."],
  ["À quoi ça sert", "Uniquement à faire fonctionner les groupes, le tirage, les invitations et quelques rappels avant l'échange ou un anniversaire que tu as ajouté, que tu peux couper dans ton profil. Tes données ne sont ni vendues ni utilisées pour de la publicité."],
  ["Chez qui c'est stocké", "Le site est hébergé par Vercel et la base de données par Neon. Les e-mails partent par Gmail. Les notifications passent par le service de ton navigateur (Apple, Google, Mozilla ou Microsoft), chiffrées. Si tu choisis la connexion Google, Google sait que tu utilises l'app. Quand tu écris une envie et que tu fais une pause, le texte de cette envie est envoyé au moteur de recherche Keenable, sans ton nom ni ton e-mail. C'est pareil quand tu ouvres une idée cadeau : seul son intitulé, ou ce que tu as tapé pour la trouver, est envoyé."],
  ["Les liens vers les boutiques", "L'app est gratuite. Certains liens des idées cadeaux et des listes partagées peuvent lui rapporter une commission si tu achètes, sans rien changer au prix. C'est alors écrit juste à côté. La boutique voit que tu viens de l'app, mais ni ton nom, ni celui de la personne à qui tu offres." + (amazonNotice() && ` ${amazonNotice()}`)],
  ["Tout effacer", "Depuis ton profil, « Supprimer mon compte » efface ton profil, tes envies, tes adresses postales, tes questions et réponses, et les groupes que tu organises. Dans les autres groupes, ton nom est remplacé pour ne pas casser le tirage."],
  ["Les règles du jeu", "L'app est gratuite et fournie telle quelle. N'ajoute que des personnes que tu connais, et n'écris rien d'illégal ou de blessant dans un groupe."],
];

export default function Confidentialite() {
  return (
    <main className="min-h-[100dvh] bg-santa-cream px-5 py-12 text-santa-ink md:py-20">
      <Head><title>Conditions et confidentialité · Secret Santa</title></Head>
      <Seo path="/confidentialite" title="Ce que Secret Santa sait de toi" description="Ce que l'app garde, qui voit quoi, et comment tout effacer." />
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="inline-flex min-h-11 items-center font-display text-[24px]">Secret Santa</Link>
        <h1 className="mt-8 font-display text-[clamp(2.6rem,8vw,4.5rem)] leading-[0.95]">Ce que l&apos;app sait de toi</h1>
        {PARTS.map(([t, d]) => (
          <section key={t} className="mt-10">
            <h2 className="text-[21px] font-bold">{t}</h2>
            <p className="mt-2 text-[18px] leading-relaxed text-santa-ink/85">{d}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
