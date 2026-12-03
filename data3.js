"use strict";
// Données du Musée 2046 (3/3) : collection insolite, Nuit de l'Info, scandales et gaffes.
window.ROOMS = window.ROOMS || [];

ROOMS.push({
  id: "insolite", name: "Salle 7 : Collection insolite", sub: "Savants fous, hasards heureux et concours Lépine", color: "#a3e635", emoji: "🦄", col: 0, row: 2,
  items: [
    ["🪐", "2006", "Pluton n'est plus une planète", "L'Union astronomique internationale rétrograde Pluton au rang de planète naine. Le Système solaire passe de neuf à huit planètes, et des générations d'écoliers doivent réapprendre la liste."],
    ["🐸", "2010", "Un Nobel grâce à du ruban adhésif", "Andre Geim et Konstantin Novoselov reçoivent le Nobel de physique pour le graphène, isolé avec du simple ruban adhésif. Geim avait déjà reçu un Ig Nobel pour avoir fait léviter une grenouille."],
    ["🐙", "2010", "Paul le poulpe", "Dans un aquarium allemand, un poulpe prédit les sept matchs de l'Allemagne et la finale de la Coupe du monde. Sans jamais se tromper."],
    ["🦘", "2014", "Philae rebondit sur une comète", "Après dix ans de voyage, le petit robot Philae se pose sur une comète... et rebondit deux fois, ses harpons n'ayant pas fonctionné. Coincé à l'ombre, il envoie quand même ses mesures."],
    ["🕺", "2014", "Gangnam Style casse YouTube", "Le clip de PSY dépasse le nombre de vues que le compteur de YouTube pouvait afficher : 2 147 483 647. YouTube doit agrandir son compteur."],
    ["👗", "2015", "La robe bleue ou blanche", "Une simple photo de robe divise la planète : bleue et noire, ou blanche et dorée ? Des scientifiques s'en servent pour étudier notre perception des couleurs. Elle était bleue et noire."],
    ["📍", "2016", "Pokémon GO", "Des millions de personnes sortent dans la rue pour attraper des créatures virtuelles. Un jeu vidéo qui fait marcher la planète entière."],
    ["🚢", "2021", "L'Ever Given bloque le canal de Suez", "Un porte-conteneurs de 400 mètres se met en travers du canal de Suez pendant six jours. Une petite pelleteuse face au navire géant devient un symbole d'Internet."],
    ["🧦", "2031", "La chaussette qui ne se perd jamais", "Premier prix du concours Lépine : une puce cousue dans chaque chaussette retrouve sa jumelle. La machine à laver ne mange plus rien."],
    ["☂️", "2037", "Le parapluie sans parapluie", "Un rideau d'air invisible écarte la pluie au-dessus de votre tête. Inventé par un retraité breton, médaille d'or au concours Lépine."],
    ["🐱", "2044", "Le traducteur pour chats", "On comprend enfin ce que disent les chats. Déception générale : c'est presque toujours « j'ai faim »."],
  ],
});

ROOMS.push({
  id: "nuit", name: "Salle 9 : La Nuit de l'Info", sub: "Salle d'honneur", color: "#facc15", emoji: "🌙", col: 1, row: 2,
  items: [
    ["🌙", "2007", "La première Nuit de l'Info", "Des équipes d'étudiants ont une seule nuit, du coucher au lever du soleil, pour développer un site. Le principe n'a pas changé depuis."],
    ["🎂", "2026", "La 20e édition", "Dans la nuit du 3 au 4 décembre 2026, la Nuit de l'Info fête ses vingt ans. Pour l'occasion, trois sujets : deux anciens et un nouveau."],
    ["🎆", "2046", "La 40e édition", "Dans notre souvenir de 2046, la Nuit de l'Info fête sa quarantième édition."],
  ],
});

ROOMS.push({
  id: "scandales", name: "Salle 8 : Scandales et gaffes", sub: "Les célébrités aussi ont des ratés", color: "#f87171", emoji: "🎤", col: 2, row: 2,
  items: [
    ["🧱", "2007", "La bravitude", "Sur la Grande Muraille de Chine, Ségolène Royal lance : « Qui va sur la Grande Muraille conquiert la bravitude. » Le mot, inventé sur place, fait le tour de la France."],
    ["🗺️", "2008", "Les 57 États d'Obama", "En pleine campagne, Barack Obama raconte avoir visité « 57 États » américains. Il n'y en a que 50. La fatigue des meetings, a-t-il expliqué."],
    ["🎙️", "2009", "« Imma let you finish »", "Aux MTV Video Music Awards, Kanye West monte sur scène pendant le discours de Taylor Swift pour dire que Beyoncé méritait le prix. La phrase devient un mème éternel."],
    ["☔", "2012", "Le président de la pluie", "Le jour de son investiture, François Hollande défile sous une pluie battante et son avion est frappé par la foudre. Le début d'une longue série de discours trempés."],
    ["🤳", "2014", "Le selfie qui a fait tomber Twitter", "Aux Oscars, Ellen DeGeneres prend un selfie avec Bradley Cooper, Meryl Streep et d'autres stars. Il est tellement partagé que Twitter tombe en panne quelques minutes."],
    ["🏆", "2016", "DiCaprio enfin oscarisé", "Après des années de mèmes sur ses défaites, Leonardo DiCaprio remporte enfin l'Oscar du meilleur acteur pour The Revenant. Internet est soulagé."],
    ["📜", "2016", "Le Nobel qui ne répondait pas", "Bob Dylan reçoit le prix Nobel de littérature... et ne répond pas à l'Académie pendant deux semaines. Il ne viendra même pas à la cérémonie."],
    ["✉️", "2017", "La mauvaise enveloppe des Oscars", "Les Oscars annoncent La La Land meilleur film. Les producteurs sont en plein discours quand on découvre l'erreur : le vrai gagnant est Moonlight."],
    ["🐦", "2017", "Covfefe", "En pleine nuit, Donald Trump publie un tweet qui se termine par un mot mystérieux : « covfefe ». Le monde entier cherche à le traduire."],
    ["🏝️", "2017", "Le Fyre Festival", "Un festival de luxe aux Bahamas, promu par des stars d'Instagram. Les festivaliers trouvent des tentes de secours et des sandwichs au fromage. L'organisateur finit en prison pour fraude."],
    ["📢", "2018", "« Senator, we run ads »", "Au Sénat américain, on demande à Mark Zuckerberg comment Facebook gagne de l'argent alors qu'il est gratuit. Réponse, impassible : « Sénateur, nous vendons de la publicité. »"],
    ["☕", "2019", "Le gobelet de Game of Thrones", "Dans un épisode de la série la plus chère de la télévision, un gobelet de café moderne traîne sur une table du château de Winterfell. HBO l'efface après coup."],
  ],
});
