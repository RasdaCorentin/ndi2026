"use strict";
// Données du Musée 2046 (2/3) : informatique, aventures humaines.
window.ROOMS = window.ROOMS || [];

ROOMS.push({
  id: "informatique", name: "Salle 5 : L'informatique", sub: "Le monde devient numérique", color: "#f472b6", emoji: "💻", col: 1, row: 0,
  items: [
    ["🌐", "2006", "Les réseaux sociaux", "Facebook s'ouvre à tout le monde et Twitter publie son premier message. Des milliards de personnes partagent en temps réel : le lien à distance d'un côté, la désinformation et le harcèlement de l'autre."],
    ["📱", "2007", "Le premier iPhone", "Un téléphone, un baladeur et un navigateur web réunis dans un écran tactile. Il a fixé la forme du smartphone pour vingt ans."],
    ["🪙", "2008", "Le Bitcoin", "Un mystérieux Satoshi Nakamoto publie le plan d'une monnaie numérique sans banque. Personne ne sait toujours qui il est."],
    ["📲", "2008", "Les magasins d'applications", "L'App Store puis l'Android Market ouvrent : n'importe quel développeur peut publier une application dans le monde entier."],
    ["🎙️", "2011", "Watson gagne à Jeopardy!", "Le programme Watson d'IBM bat les deux plus grands champions du jeu télévisé Jeopardy!, en comprenant des questions pleines de jeux de mots."],
    ["🍓", "2012", "Le Raspberry Pi", "Un ordinateur complet de la taille d'une carte bancaire, vendu 35 dollars, pour apprendre la programmation. Des dizaines de millions d'exemplaires vendus."],
    ["♟️", "2016", "AlphaGo bat le champion de go", "L'IA AlphaGo bat Lee Sedol, l'un des meilleurs joueurs de go au monde, 4 parties à 1. Son 37e coup de la deuxième partie stupéfie les experts."],
    ["🎵", "2016", "TikTok et la vidéo courte", "Des vidéos de quelques secondes choisies par un algorithme de recommandation. Plus d'un milliard d'utilisateurs en quelques années."],
    ["🔒", "2018", "Le RGPD", "L'Europe impose des règles pour protéger les données personnelles : chacun peut savoir ce qu'on sait de lui et demander à l'effacer."],
    ["🧊", "2019", "La suprématie quantique", "Le processeur quantique Sycamore de Google réalise en 200 secondes un calcul qui, selon Google, aurait pris 10 000 ans à un superordinateur."],
    ["🍏", "2020", "La puce Apple M1", "Une puce basée sur l'architecture ARM : plus rapide, moins gourmande. La preuve qu'on peut gagner en puissance en consommant moins."],
    ["🔬", "2020", "AlphaFold et les protéines", "Une IA prédit la forme des protéines avec une précision proche du laboratoire. Prix Nobel de chimie 2024 pour ses créateurs."],
    ["🖼️", "2021", "Les NFT", "Un certificat numérique qui prouve la possession d'un objet numérique. Une fièvre mondiale, puis un marché effondré dès 2022 : une mode n'est pas toujours un progrès."],
    ["💬", "2022", "Les grands modèles de langage", "Avec ChatGPT, l'ordinateur comprend enfin nos phrases de tous les jours : 100 millions d'utilisateurs en deux mois."],
    ["🧠", "2024", "Neuralink", "Un implant cérébral permet à un patient paralysé de déplacer un curseur par la pensée. L'espoir de l'autonomie, et de vraies questions d'éthique."],
    ["🤖", "2025", "L'IA agentique", "Les IA ne se contentent plus de répondre : elles agissent, en découpant un objectif en étapes. L'humain fixe le but, donne les limites et valide."],
    ["✨", "2025", "Le vibe coding", "Décrire en langage courant ce que l'on veut et laisser l'IA écrire le code. Des gens qui n'ont jamais programmé créent leur propre application."],
  ],
});

ROOMS.push({
  id: "aventures", name: "Salle 6 : Aventures humaines", sub: "Ensemble, on va plus loin", color: "#2dd4bf", emoji: "🤝", col: 2, row: 1,
  items: [
    ["📚", "2006", "Un million d'articles sur Wikipédia", "La Wikipédia anglophone atteint un million d'articles, écrits gratuitement par des bénévoles du monde entier. La version française suivra en 2010."],
    ["🏃", "2009", "9,58 secondes", "À Berlin, Usain Bolt court le 100 mètres en 9,58 secondes. Plus de quinze ans plus tard, personne n'a fait mieux."],
    ["🪂", "2012", "Le saut depuis la stratosphère", "Felix Baumgartner saute d'un ballon à 39 km d'altitude et franchit le mur du son en chute libre."],
    ["🪣", "2014", "L'Ice Bucket Challenge", "Des millions de gens se versent un seau d'eau glacée sur la tête. Plus de 100 millions de dollars récoltés contre la maladie de Charcot, qui aident à découvrir un nouveau gène lié à la maladie."],
    ["🌍", "2015", "L'accord de Paris", "À la COP21, près de 200 pays s'engagent ensemble à limiter le réchauffement climatique bien en dessous de 2 °C."],
    ["✈️", "2016", "Le tour du monde au soleil", "Bertrand Piccard et André Borschberg bouclent le tour du monde à bord de Solar Impulse 2, un avion qui vole uniquement à l'énergie solaire."],
    ["🤿", "2018", "Le sauvetage de la grotte de Tham Luang", "En Thaïlande, douze jeunes footballeurs et leur entraîneur sont bloqués dans une grotte inondée. Des plongeurs du monde entier les sortent tous vivants après 18 jours."],
    ["👨‍🚀", "2021", "Un Français aux commandes de l'ISS", "Thomas Pesquet devient le premier Français commandant de la Station spatiale internationale."],
    ["🌤️", "2023", "La couche d'ozone guérit", "L'ONU confirme que la couche d'ozone se reconstitue grâce à l'interdiction mondiale des CFC. Le trou devrait se refermer vers 2066 au-dessus de l'Antarctique."],
    ["⛪", "2024", "Notre-Dame renaît", "Ravagée par un incendie en 2019, la cathédrale Notre-Dame de Paris rouvre cinq ans plus tard, restaurée par des centaines d'artisans et de compagnons."],
    ["🛰️", "2024", "Voyager réparée à 24 milliards de km", "Des ingénieurs de la NASA réparent à distance la sonde Voyager 1, lancée en 1977, en réécrivant son programme. Chaque message met 22 heures à arriver."],
    ["🌊", "2033", "Le grand nettoyage des océans", "Une flotte de bateaux autonomes et des millions de bénévoles retirent le plastique du Pacifique. Le « septième continent » n'existe plus."],
    ["🎓", "2039", "L'école pour tous", "Grâce aux satellites et à des tuteurs bénévoles du monde entier, plus aucun enfant n'est privé d'école."],
  ],
});
