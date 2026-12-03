"use strict";
// Données du Musée 2046 (1/3) : santé, espace, énergie, technologie.
// Format d'un tableau : [emoji, année, titre, texte]
window.ROOMS = window.ROOMS || [];

ROOMS.push({
  id: "sante", name: "Salle 1 : La santé", sub: "Soigner et protéger", color: "#34d399", emoji: "🧬", col: 0, row: 0,
  items: [
    ["🧫", "2010", "La première cellule synthétique", "L'équipe de Craig Venter fait fonctionner une bactérie avec un génome entièrement écrit par ordinateur. La vie devient, en partie, programmable."],
    ["✂️", "2012", "CRISPR", "Des ciseaux pour corriger l'ADN et soigner des maladies génétiques. Emmanuelle Charpentier et Jennifer Doudna reçoivent le prix Nobel de chimie en 2020."],
    ["💊", "2013", "Guérir l'hépatite C", "Un traitement en comprimés, le sofosbuvir, guérit plus de 90 % des malades de l'hépatite C en quelques semaines."],
    ["🛡️", "2019", "Un vaccin contre Ebola", "Testé en Guinée dès 2015 en pleine épidémie, le vaccin contre Ebola est autorisé en 2019. Une maladie terrifiante devient évitable."],
    ["💉", "2020", "Les vaccins ARN", "Des vaccins créés en quelques mois face à une pandémie."],
    ["🦟", "2021", "Le premier vaccin contre le paludisme", "L'OMS recommande le premier vaccin contre le paludisme, une maladie qui tue chaque année des centaines de milliers d'enfants."],
    ["🏅", "2023", "Le Nobel de l'ARN", "Katalin Karikó et Drew Weissman reçoivent le prix Nobel de médecine pour les travaux qui ont rendu les vaccins ARN possibles. Karikó a longtemps travaillé sans être soutenue."],
    ["🩸", "2023", "La première thérapie CRISPR", "Le Royaume-Uni autorise le premier traitement basé sur CRISPR, contre la drépanocytose : on corrige la maladie dans les cellules du patient."],
    ["🎗️", "2024", "Une piqûre tous les six mois contre le VIH", "Des essais montrent qu'une injection de lénacapavir deux fois par an protège presque totalement contre le VIH."],
    ["🤧", "2034", "Le vaccin universel contre la grippe", "Un seul vaccin protège contre toutes les grippes, même celles qui n'existent pas encore. Fini le vaccin à refaire chaque hiver."],
    ["🫀", "2041", "Les organes imprimés", "Des imprimantes 3D fabriquent un rein ou un cœur à partir des cellules du patient. Les listes d'attente de greffe disparaissent."],
  ],
});

ROOMS.push({
  id: "espace", name: "Salle 2 : L'espace", sub: "Vers les étoiles", color: "#a78bfa", emoji: "🚀", col: 1, row: 1,
  items: [
    ["🔭", "2009", "Le télescope Kepler", "Kepler part chasser les planètes autour d'autres étoiles. Il en découvre plus de 2 600 : la Terre n'est qu'une planète parmi des milliards."],
    ["⚛️", "2012", "Le boson de Higgs", "Au CERN, près de Genève, le LHC confirme l'existence du boson de Higgs, la particule qui explique pourquoi la matière a une masse."],
    ["🤖", "2012", "Curiosity sur Mars", "Un robot de la taille d'une voiture est déposé sur Mars par une grue volante. Il y roule encore plus de dix ans après."],
    ["🌑", "2015", "Le vrai visage de Pluton", "Après neuf ans de voyage, la sonde New Horizons survole Pluton et révèle un immense glacier en forme de cœur."],
    ["🌊", "2015", "Les ondes gravitationnelles", "Les détecteurs LIGO captent une vibration de l'espace-temps née de la collision de deux trous noirs. Einstein l'avait prédite cent ans plus tôt."],
    ["🛬", "2015", "La fusée qui revient se poser", "Pour la première fois, l'étage d'une fusée Falcon 9 revient se poser debout après un lancement. Les fusées deviennent réutilisables."],
    ["🕳️", "2019", "La première photo d'un trou noir", "Huit radiotélescopes reliés à travers la planète photographient l'ombre du trou noir de la galaxie M87."],
    ["🚁", "2021", "Ingenuity vole sur Mars", "Un petit hélicoptère de 1,8 kg réussit le premier vol motorisé sur une autre planète. Prévu pour 5 vols, il en fera 72."],
    ["🌌", "2022", "Les images du télescope James Webb", "Lancé à Noël 2021, le télescope James Webb livre ses premières images : des galaxies nées peu après le Big Bang."],
    ["☄️", "2022", "DART dévie un astéroïde", "La NASA percute volontairement un astéroïde et modifie sa trajectoire. Première répétition de défense planétaire réussie."],
    ["🌕", "2023", "L'Inde au pôle Sud de la Lune", "Chandrayaan-3 se pose près du pôle Sud lunaire, une première, pour un budget plus petit que celui de certains films hollywoodiens."],
    ["🦾", "2024", "La fusée rattrapée au vol", "Le premier étage géant de Starship revient vers sa tour de lancement, qui le rattrape avec deux bras mécaniques."],
    ["🌳", "2038", "Le premier arbre martien", "Un arbre planté sur Mars survit deux ans dans l'atmosphère, premier pas vers la terraformation."],
    ["🏗️", "2040", "Hubs et bunkers lunaires", "Des bases permanentes sur la Lune, où des ouvriers récoltent les pierres lunaires."],
    ["📡", "2044", "Communication quantique instantanée", "Un message envoyé à des années-lumière en quelques secondes grâce au quantique."],
    ["🌀", "2045", "Téléportation par trous de ver", "Des raccourcis à travers l'espace-temps pour se déplacer sans traverser la distance."],
    ["🪐", "2046", "Terraformation de Mars", "Une planète rendue peu à peu habitable : l'idée d'une seconde Terre prend forme."],
  ],
});

ROOMS.push({
  id: "energie", name: "Salle 3 : L'énergie", sub: "Propre et abondante", color: "#fb923c", emoji: "⚡", col: 2, row: 0,
  items: [
    ["🔋", "2019", "Le Nobel de la batterie lithium-ion", "Goodenough, Whittingham et Yoshino sont récompensés pour la batterie de nos téléphones et voitures électriques. Goodenough a alors 97 ans."],
    ["☀️", "2020", "Le solaire le moins cher de l'histoire", "L'Agence internationale de l'énergie annonce que l'électricité solaire est devenue l'une des moins chères jamais produites."],
    ["🔥", "2022", "L'ignition de la fusion", "Aux États-Unis, le laser géant NIF obtient pour la première fois plus d'énergie de la fusion que celle envoyée sur le combustible."],
    ["🏭", "2030", "Mini-réacteurs nucléaires", "Une mini centrale nucléaire portative, installable au plus près des besoins."],
    ["🔌", "2035", "Batterie sur puce", "Une puce minuscule qui stocke d'immenses quantités d'énergie : le stockage n'est plus un problème."],
    ["🌞", "2040", "La fusion nucléaire", "Reproduire l'énergie du Soleil sur Terre : une électricité abondante et propre."],
    ["💧", "2041", "Voitures à l'eau", "Des véhicules qui roulent grâce à l'eau, sans émission polluante."],
    ["⚫", "2042", "Générateur de trou noir", "Fabriquer un trou noir à la demande, pour l'énergie et pour les voyages."],
  ],
});

ROOMS.push({
  id: "technologie", name: "Salle 4 : Technologie et mobilité", sub: "Se déplacer autrement", color: "#38bdf8", emoji: "🛸", col: 0, row: 1,
  items: [
    ["🚄", "2007", "Le record du TGV", "Une rame TGV atteint 574,8 km/h entre Paris et Strasbourg. Le record du monde de vitesse sur rail tient toujours."],
    ["🦿", "2014", "Le coup d'envoi en exosquelette", "À la Coupe du monde au Brésil, un jeune homme paraplégique donne le coup d'envoi grâce à un exosquelette commandé par son cerveau."],
    ["🚕", "2020", "Les taxis sans chauffeur", "À Phoenix, aux États-Unis, n'importe qui peut commander un taxi Waymo sans personne au volant."],
    ["📦", "2026", "Livraison par drone", "Déjà une réalité, mais bientôt une pièce de musée."],
    ["🌫️", "2036", "Smart Dust", "Des poussières électroniques autonomes qui captent, se déplacent et ont leur propre énergie."],
    ["🚇", "2039", "Le train sous vide", "Un train file dans un tube sans air : Paris-Marseille en une heure, sans bruit ni pollution."],
    ["🚙", "2043", "Voitures volantes", "Des voitures qui décollent directement de la route et passent au-dessus des embouteillages."],
  ],
});
