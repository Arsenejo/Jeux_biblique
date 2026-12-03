/**
 * PACK COMPLET — 8 NOUVEAUX JEUX DE VÉRITÉ & DISCERNEMENT BIBLIQUE (V2.1)
 * Toutes les citations bibliques sont fidèles à la version Louis Segond 1910 (domaine public).
 * Œuvre de l'Église Évangélique Assemblée de la Grâce (Issia, Côte d'Ivoire).
 */

/* ============================================================================
   1. L'ÉPREUVE DES BÉRÉENS — « Est-ce vraiment dans la Bible ? » (Actes 17:11)
   verdict: "authentique" | "mythe" | "deforme"
   ============================================================================ */
export const BEREAN_TEST_ITEMS = [
  {
    id: "ber-1",
    citation: "Aide-toi, le ciel t'aidera.",
    verdict: "mythe",
    ref: "Psaume 121:1-2",
    vraiVerset: "Je lève mes yeux vers les montagnes... D'où me viendra le secours ? Le secours me vient de l'Éternel, qui a fait les cieux et la terre.",
    explication: "Ce proverbe vient de Jean de La Fontaine, pas de la Bible ! Les Écritures enseignent au contraire que notre salut et notre secours viennent de la grâce de Dieu, même lorsque nous sommes sans force (Romains 5:6)."
  },
  {
    id: "ber-2",
    citation: "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
    verdict: "authentique",
    ref: "Psaume 119:105",
    vraiVerset: "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
    explication: "Authentique mot pour mot (Louis Segond 1910) ! La Parole éclaire chaque pas concret du disciple au quotidien."
  },
  {
    id: "ber-3",
    citation: "L'argent est la racine de tous les maux.",
    verdict: "deforme",
    ref: "1 Timothée 6:10",
    vraiVerset: "Car l'amour de l'argent est une racine de tous les maux ; et quelques-uns, en étant possédés, se sont égarés loin de la foi, et se sont jetés eux-mêmes dans bien des tourments.",
    explication: "Nuance décisive ! Paul ne condamne pas l'argent en soi, mais « l'amour de l'argent » (la cupidité) comme une racine de tous les maux."
  },
  {
    id: "ber-4",
    citation: "Dieu ne te donne jamais une épreuve plus grande que ce que tu peux supporter seul.",
    verdict: "deforme",
    ref: "1 Corinthiens 10:13",
    vraiVerset: "Aucune tentation ne vous est survenue qui n'ait été humaine, et Dieu, qui est fidèle, ne permettra pas que vous soyez tentés au delà de vos forces ; mais avec la tentation il préparera aussi le moyen d'en sortir, afin que vous puissiez la supporter.",
    explication: "Ce verset parle précisément de la tentation et de la fidélité de Dieu qui prépare une issue — non pas de tout porter seuls sans Lui (cf. 2 Corinthiens 1:8-9)."
  },
  {
    id: "ber-5",
    citation: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu'il ait la vie éternelle.",
    verdict: "authentique",
    ref: "Jean 3:16",
    vraiVerset: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu'il ait la vie éternelle.",
    explication: "Cœur de l'Évangile ! Citation exacte de Jean 3:16 (Louis Segond 1910)."
  },
  {
    id: "ber-6",
    citation: "Dieu travaille de manière mystérieuse et impénétrable.",
    verdict: "mythe",
    ref: "Ésaïe 55:8-9",
    vraiVerset: "Car mes pensées ne sont pas vos pensées, et vos voies ne sont pas mes voies, dit l'Éternel. Autant les cieux sont élevés au-dessus de la terre, autant mes voies sont élevées au-dessus de vos voies, et mes pensées au-dessus de vos pensées.",
    explication: "Cette formule vient d'un cantique anglais du XVIIIe siècle (William Cowper). L'idée biblique proche se trouve en Ésaïe 55:8-9 et Romains 11:33."
  },
  {
    id: "ber-7",
    citation: "Je puis tout par mes propres efforts qui me fortifient.",
    verdict: "deforme",
    ref: "Philippiens 4:13",
    vraiVerset: "Je puis tout par celui qui me fortifie.",
    explication: "Attention au contresens ! La force du chrétien ne vient pas de ses propres efforts, mais « par celui qui me fortifie » : Christ Lui-même, dans l'abondance comme dans la disette."
  },
  {
    id: "ber-8",
    citation: "La propreté est la sœur de la piété.",
    verdict: "mythe",
    ref: "Psaume 51:12",
    vraiVerset: "O Dieu ! crée en moi un cœur pur, renouvelle en moi un esprit bien disposé.",
    explication: "Expression popularisée par un sermon de John Wesley (1778), jamais écrite dans la Bible. La Bible insiste surtout sur la pureté du cœur lavé par Christ."
  },
  {
    id: "ber-9",
    citation: "L'Éternel est mon berger : je ne manquerai de rien.",
    verdict: "authentique",
    ref: "Psaume 23:1",
    vraiVerset: "L'Éternel est mon berger : je ne manquerai de rien.",
    explication: "Authentique ! Premier verset du Psaume 23, cantique de confiance de David."
  },
  {
    id: "ber-10",
    citation: "Ne jugez jamais personne, quoi qu'il fasse.",
    verdict: "deforme",
    ref: "Matthieu 7:1-2",
    vraiVerset: "Ne jugez point, afin que vous ne soyez point jugés. Car on vous jugera du jugement dont vous jugez, et l'on vous mesurera avec la mesure dont vous mesurez.",
    explication: "Jésus condamne le jugement hypocrite et orgueilleux (la poutre et la paille), tout en appelant ailleurs à juger selon la justice (Jean 7:24) et à reconnaître l'arbre à ses fruits (Matthieu 7:16)."
  },
  {
    id: "ber-11",
    citation: "Quand un croyant meurt, Dieu gagne un nouvel ange au ciel.",
    verdict: "mythe",
    ref: "1 Corinthiens 15:52",
    vraiVerset: "En un instant, en un clin d'œil, à la dernière trompette. La trompette sonnera, et les morts ressusciteront incorruptibles, et nous, nous serons changés.",
    explication: "Idée populaire absente de la Bible ! Les anges sont des créatures distinctes ; les croyants ne deviennent pas des anges mais des enfants de Dieu ressuscités en gloire (1 Jean 3:2)."
  },
  {
    id: "ber-12",
    citation: "Car le salaire du péché, c'est la mort ; mais le don gratuit de Dieu, c'est la vie éternelle en Jésus-Christ notre Seigneur.",
    verdict: "authentique",
    ref: "Romains 6:23",
    vraiVerset: "Car le salaire du péché, c'est la mort ; mais le don gratuit de Dieu, c'est la vie éternelle en Jésus-Christ notre Seigneur.",
    explication: "Authentique mot pour mot ! Un résumé lumineux de la grâce opposée au mérite."
  },
  {
    id: "ber-13",
    citation: "Là où deux ou trois sont assemblés en mon nom, je suis au milieu d'eux.",
    verdict: "authentique",
    ref: "Matthieu 18:20",
    vraiVerset: "Car là où deux ou trois sont assemblés en mon nom, je suis au milieu d'eux.",
    explication: "Authentique ! Promesse précieuse de la présence de Jésus au cœur de l'assemblée fraternelle."
  },
  {
    id: "ber-14",
    citation: "L'orgueil précède toujours la réussite.",
    verdict: "deforme",
    ref: "Proverbes 16:18",
    vraiVerset: "L'arrogance précède la ruine, et l'orgueil précède la chute.",
    explication: "C'est tout l'inverse ! Proverbes 16:18 avertit clairement : « L'arrogance précède la ruine, et l'orgueil précède la chute. »"
  },
  {
    id: "ber-15",
    citation: "Confie-toi en l'Éternel de tout ton cœur, et ne t'appuie pas sur ta sagesse.",
    verdict: "authentique",
    ref: "Proverbes 3:5-6",
    vraiVerset: "Confie-toi en l'Éternel de tout ton cœur, et ne t'appuie pas sur ta sagesse ; reconnais-le dans toutes tes voies, et il aplanira tes sentiers.",
    explication: "Authentique ! L'appel intemporel à marcher dans la confiance et l'humilité devant Dieu."
  }
];

/* ============================================================================
   2. PROPHÉTIE & ACCOMPLISSEMENT — Pont Ancien ↔ Nouveau Testament
   ============================================================================ */
export const PROPHECY_FULFILLMENT_ITEMS = [
  {
    id: "proph-1",
    theme: "Naissance du Messie",
    atRef: "Michée 5:1 (5:2)",
    atTexte: "Et toi, Bethléhem Éphrata, petite entre les milliers de Juda, de toi sortira pour moi celui qui dominera sur Israël.",
    ntRef: "Matthieu 2:1",
    ntTexte: "Jésus étant né à Bethléhem en Judée, au temps du roi Hérode, voici des mages d'Orient arrivèrent à Jérusalem.",
    distracteurs: [
      { ref: "Luc 2:42", texte: "Lorsqu'il fut âgé de douze ans, ils y montèrent, selon la coutume de la fête." },
      { ref: "Jean 2:1", texte: "Trois jours après, il y eut des noces à Cana en Galilée." },
      { ref: "Actes 9:3", texte: "Comme il était en chemin, et qu'il approchait de Damas, tout à coup une lumière venant du ciel resplendit autour de lui." }
    ],
    pont: "Sept siècles avant la naissance de Jésus, Michée désignait précisément Bethléhem comme lieu de naissance du Roi promis."
  },
  {
    id: "proph-2",
    theme: "Emmanuel — Dieu avec nous",
    atRef: "Ésaïe 7:14",
    atTexte: "Voici, la jeune fille deviendra enceinte, elle enfantera un fils, et elle lui donnera le nom d'Emmanuel.",
    ntRef: "Matthieu 1:22-23",
    ntTexte: "Tout cela arriva afin que s'accomplît ce que le Seigneur avait annoncé par le prophète : Voici, la vierge sera enceinte, elle enfantera un fils, et on lui donnera le nom d'Emmanuel, ce qui signifie Dieu avec nous.",
    distracteurs: [
      { ref: "Marc 1:9", texte: "En ce temps-là, Jésus vint de Nazareth en Galilée, et il fut baptisé par Jean dans le Jourdain." },
      { ref: "Jean 11:43", texte: "Ayant dit cela, il cria d'une voix forte : Lazare, sors !" },
      { ref: "Luc 19:5", texte: "Lorsque Jésus fut arrivé à cet endroit, il leva les yeux et lui dit : Zachée, hâte-toi de descendre." }
    ],
    pont: "Matthieu cite directement Ésaïe 7:14 pour montrer qu'en Jésus, Dieu vient habiter parmi les hommes."
  },
  {
    id: "proph-3",
    theme: "Le Serviteur souffrant",
    atRef: "Ésaïe 53:5",
    atTexte: "Mais il était blessé pour nos péchés, brisé pour nos iniquités ; le châtiment qui nous donne la paix est tombé sur lui, et c'est par ses meurtrissures que nous sommes guéris.",
    ntRef: "1 Pierre 2:24",
    ntTexte: "Lui qui a porté lui-même nos péchés en son corps sur le bois, afin que morts aux péchés nous vivions pour la justice ; lui par les meurtrissures duquel vous avez été guéris.",
    distracteurs: [
      { ref: "Matthieu 5:14", texte: "Vous êtes la lumière du monde. Une ville située sur une montagne ne peut être cachée." },
      { ref: "Actes 2:4", texte: "Et ils furent tous remplis du Saint-Esprit, et se mirent à parler en d'autres langues." },
      { ref: "Luc 10:27", texte: "Tu aimeras le Seigneur, ton Dieu, de tout ton cœur, de toute ton âme, de toute ta force, et de toute ta pensée." }
    ],
    pont: "L'apôtre Pierre reprend presque mot pour mot Ésaïe 53 pour expliquer l'œuvre salvatrice de Jésus à la croix."
  },
  {
    id: "proph-4",
    theme: "L'entrée humble à Jérusalem",
    atRef: "Zacharie 9:9",
    atTexte: "Voici, ton roi vient à toi ; il est juste et victorieux, il est humble et monté sur un âne, sur un âne, le petit d'une ânesse.",
    ntRef: "Matthieu 21:4-5",
    ntTexte: "Or, ceci arriva afin que s'accomplît ce qui avait été annoncé par le prophète : Dites à la fille de Sion : Voici, ton roi vient à toi, plein de douceur, et monté sur un âne, sur un ânon, le petit d'une ânesse.",
    distracteurs: [
      { ref: "Jean 6:11", texte: "Jésus prit les pains, rendit grâces, et les distribua à ceux qui étaient assis." },
      { ref: "Marc 4:39", texte: "S'étant réveillé, il menaça le vent, et dit à la mer : Silence ! tais-toi !" },
      { ref: "Luc 24:6", texte: "Il n'est point ici, mais il est ressuscité." }
    ],
    pont: "L'entrée de Jésus à Jérusalem sur un ânon accomplit avec exactitude la venue du Roi de paix annoncée par Zacharie."
  },
  {
    id: "proph-5",
    theme: "Les vêtements tirés au sort",
    atRef: "Psaume 22:19 (22:18)",
    atTexte: "Ils se partagent mes vêtements, ils tirent au sort ma tunique.",
    ntRef: "Jean 19:24",
    ntTexte: "Ils dirent donc entre eux : Ne la déchirons pas, mais tirons au sort à qui elle sera. Cela arriva afin que s'accomplît cette parole de l'Écriture : Ils se sont partagé mes vêtements, et ils ont tiré au sort ma tunique.",
    distracteurs: [
      { ref: "Matthieu 14:25", texte: "A la quatrième veille de la nuit, Jésus alla vers eux, marchant sur la mer." },
      { ref: "Luc 4:18", texte: "L'Esprit du Seigneur est sur moi, parce qu'il m'a oint pour annoncer une bonne nouvelle aux pauvres." },
      { ref: "Actes 1:9", texte: "Après avoir dit cela, il fut élevé pendant qu'ils le regardaient, et une nuée le déroba à leurs yeux." }
    ],
    pont: "Le Psaume 22 décrit mille ans à l'avance les détails précis de la crucifixion de Christ, jusqu'au tirage au sort de sa tunique."
  },
  {
    id: "proph-6",
    theme: "La trahison d'un proche",
    atRef: "Psaume 41:10 (41:9)",
    atTexte: "Celui-là même avec qui j'étais en paix, qui avait ma confiance et qui mangeait mon pain, lève le talon contre moi.",
    ntRef: "Jean 13:18",
    ntTexte: "Mais il faut que l'Écriture s'accomplisse : Celui qui mange avec moi le pain a levé son talon contre moi.",
    distracteurs: [
      { ref: "Jean 1:29", texte: "Le lendemain, il vit Jésus venant à lui, et il dit : Voici l'Agneau de Dieu, qui ôte le péché du monde." },
      { ref: "Matthieu 17:2", texte: "Il fut transfiguré devant eux ; son visage resplendit comme le soleil." },
      { ref: "Luc 7:14", texte: "Il s'approcha, et toucha le cercueil... Jeune homme, je te le dis, lève-toi !" }
    ],
    pont: "Lors du dernier repas, Jésus annonce la trahison de Judas en citant le Psaume 41 pour fortifier la foi des disciples."
  },
  {
    id: "proph-7",
    theme: "L'appel hors d'Égypte",
    atRef: "Osée 11:1",
    atTexte: "Quand Israël était jeune, je l'aimais, et j'appelai mon fils hors d'Égypte.",
    ntRef: "Matthieu 2:14-15",
    ntTexte: "Joseph se leva, prit de nuit le petit enfant et sa mère, et se retira en Égypte. Il y resta jusqu'à la mort d'Hérode, afin que s'accomplît ce que le Seigneur avait annoncé par le prophète : J'ai appelé mon fils hors d'Égypte.",
    distracteurs: [
      { ref: "Marc 10:14", texte: "Laissez venir à moi les petits enfants, et ne les en empêchez pas." },
      { ref: "Jean 4:7", texte: "Une femme de Samarie vint puiser de l'eau. Jésus lui dit : Donne-moi à boire." },
      { ref: "Actes 16:31", texte: "Paul et Silas répondirent : Crois au Seigneur Jésus, et tu seras sauvé, toi et ta famille." }
    ],
    pont: "Jésus revit l'histoire d'Israël comme le Fils fidèle appelé hors d'Égypte."
  },
  {
    id: "proph-8",
    theme: "Le précurseur dans le désert",
    atRef: "Ésaïe 40:3",
    atTexte: "Une voix crie : Préparez au désert le chemin de l'Éternel, aplanissez dans les lieux arides une route pour notre Dieu.",
    ntRef: "Jean 1:23",
    ntTexte: "Moi, dit-il, je suis la voix de celui qui crie dans le désert : Aplanissez le chemin du Seigneur, comme a dit Ésaïe, le prophète.",
    distracteurs: [
      { ref: "Matthieu 28:19", texte: "Allez, faites de toutes les nations des disciples, les baptisant au nom du Père, du Fils et du Saint-Esprit." },
      { ref: "Luc 23:34", texte: "Jésus dit : Père, pardonne-leur, car ils ne savent ce qu'ils font." },
      { ref: "Jean 20:28", texte: "Thomas lui répondit : Mon Seigneur et mon Dieu !" }
    ],
    pont: "Jean-Baptiste s'identifie explicitement à la voix annoncée par Ésaïe pour préparer les cœurs à la venue du Seigneur."
  },
  {
    id: "proph-9",
    theme: "La Nouvelle Alliance",
    atRef: "Jérémie 31:31",
    atTexte: "Voici, les jours viennent, dit l'Éternel, où je ferai avec la maison d'Israël et la maison de Juda une alliance nouvelle.",
    ntRef: "Luc 22:20",
    ntTexte: "Il prit de même la coupe, après le souper, et la leur donna, en disant : Cette coupe est la nouvelle alliance en mon sang, qui est répandu pour vous.",
    distracteurs: [
      { ref: "Matthieu 4:4", texte: "L'homme ne vivra pas de pain seulement, mais de toute parole qui sort de la bouche de Dieu." },
      { ref: "Marc 12:17", texte: "Rendez à César ce qui est à César, et à Dieu ce qui est à Dieu." },
      { ref: "Actes 3:6", texte: "Je n'ai ni argent, ni or ; mais ce que j'ai, je te le donne : au nom de Jésus-Christ de Nazareth, lève-toi et marche." }
    ],
    pont: "Par son sang versé, Jésus inaugure la Nouvelle Alliance promise par Jérémie, gravée dans les cœurs par l'Esprit (Hébreux 8:8-10)."
  },
  {
    id: "proph-10",
    theme: "La victoire sur la mort",
    atRef: "Psaume 16:10",
    atTexte: "Car tu ne livreras pas mon âme au séjour des morts, tu ne permettras pas que ton bien-aimé voie la corruption.",
    ntRef: "Actes 2:31",
    ntTexte: "C'est la résurrection du Christ qu'il a prévue et annoncée, en disant qu'il ne serait pas abandonné dans le séjour des morts et que sa chair ne verrait pas la corruption.",
    distracteurs: [
      { ref: "Jean 15:5", texte: "Je suis le cep, vous êtes les sarments." },
      { ref: "Luc 6:31", texte: "Ce que vous voulez que les hommes fassent pour vous, faites-le de même pour eux." },
      { ref: "Matthieu 6:9", texte: "Voici donc comment vous devez prier : Notre Père qui es aux cieux !" }
    ],
    pont: "Le jour de la Pentecôte, Pierre prouve par le Psaume 16 que David prophétisait la résurrection du Christ."
  },
  {
    id: "proph-11",
    theme: "L'effusion du Saint-Esprit",
    atRef: "Joël 2:28 (3:1)",
    atTexte: "Après cela, je répandrai mon esprit sur toute chair ; vos fils et vos filles prophétiseront.",
    ntRef: "Actes 2:16-17",
    ntTexte: "Mais c'est ici ce qui a été dit par le prophète Joël : Dans les derniers jours, dit Dieu, je répandrai de mon Esprit sur toute chair.",
    distracteurs: [
      { ref: "Jean 8:12", texte: "Je suis la lumière du monde ; celui qui me suit ne marchera pas dans les ténèbres." },
      { ref: "Luc 15:24", texte: "Car mon fils que voici était mort, et il est revenu à la vie." },
      { ref: "Matthieu 22:37", texte: "Tu aimeras le Seigneur, ton Dieu, de tout ton cœur, de toute ton âme, et de toute ta pensée." }
    ],
    pont: "La Pentecôte accomplit la grande promesse de Joël : Dieu répand son Esprit sur tous ceux qui invoquent le nom du Seigneur."
  },
  {
    id: "proph-12",
    theme: "Les trente pièces d'argent",
    atRef: "Zacharie 11:12",
    atTexte: "Et ils pesèrent pour mon salaire trente sicles d'argent.",
    ntRef: "Matthieu 26:15",
    ntTexte: "Que voulez-vous me donner, et je vous le livrerai ? Et ils lui payèrent trente pièces d'argent.",
    distracteurs: [
      { ref: "Marc 12:42", texte: "Il vint aussi une pauvre veuve, elle y mit deux petites pièces, faisant un quart de sou." },
      { ref: "Luc 15:8", texte: "Ou quelle femme, si elle a dix drachmes, et qu'elle en perde une, n'allume une lampe ?" },
      { ref: "Jean 12:3", texte: "Marie, ayant pris une livre d'un parfum de nard pur de grand prix, oignit les pieds de Jésus." }
    ],
    pont: "Le prix exact versé à Judas (30 pièces d'argent, puis l'achat du champ du potier) fait écho à la prophétie de Zacharie 11:12-13."
  }
];

/* ============================================================================
   3. PAROLES DE VÉRITÉ — « Qui a dit cela et dans quel contexte ? »
   ============================================================================ */
export const WHO_SAID_IT_ITEMS = [
  {
    id: "ws-1",
    citation: "Me voici, envoie-moi.",
    ref: "Ésaïe 6:8",
    auteur: "Le prophète Ésaïe",
    optionsAuteur: ["Le prophète Ésaïe", "Moïse au buisson ardent", "L'apôtre Paul", "Le roi Salomon"],
    contexte: "Après avoir vu la gloire de l'Éternel et été purifié, Ésaïe répond à l'appel de Dieu pour parler à Israël.",
    optionsContexte: [
      "Après avoir vu la gloire de l'Éternel et été purifié, Ésaïe répond à l'appel de Dieu pour parler à Israël.",
      "Avant de traverser la mer Rouge devant l'armée de Pharaon.",
      "Lors de la dédicace du temple de Jérusalem."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-2",
    citation: "Seigneur, à qui irions-nous ? Tu as les paroles de la vie éternelle.",
    ref: "Jean 6:68",
    auteur: "Simon Pierre",
    optionsAuteur: ["Simon Pierre", "Jean-Baptiste", "L'apôtre Thomas", "Nicodème"],
    contexte: "Plusieurs disciples venaient de quitter Jésus ; Jésus demande aux Douze s'ils veulent aussi s'en aller.",
    optionsContexte: [
      "Plusieurs disciples venaient de quitter Jésus ; Jésus demande aux Douze s'ils veulent aussi s'en aller.",
      "Au moment de l'ascension sur le mont des Oliviers.",
      "Devant le sanhédrin après la guérison du boiteux."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-3",
    citation: "Vous ne mourrez point ; mais Dieu sait que, le jour où vous en mangerez, vos yeux s'ouvriront, et que vous serez comme des dieux.",
    ref: "Genèse 3:4-5",
    auteur: "Le serpent (Satan)",
    optionsAuteur: ["Le serpent (Satan)", "Adam dans le jardin", "Un faux prophète d'Israël", "Pharaon devant Moïse"],
    contexte: "Parole trompeuse dans le jardin d'Éden : le serpent contredit directement la parole de Dieu pour séduire Ève.",
    optionsContexte: [
      "Parole trompeuse dans le jardin d'Éden : le serpent contredit directement la parole de Dieu pour séduire Ève.",
      "Une promesse donnée par Dieu à Noé après le déluge.",
      "Un conseil de sagesse du livre des Proverbes."
    ],
    isAdversaryOrMistaken: true,
    alerteDiscernement: "Attention au contexte ! Tout ce qui est rapporté dans la Bible n'est pas un ordre de Dieu : ici la Bible dévoile le mensonge du tentateur."
  },
  {
    id: "ws-4",
    citation: "Où tu iras j'irai, où tu demeureras je demeurerai ; ton peuple sera mon peuple, et ton Dieu sera mon Dieu.",
    ref: "Ruth 1:16",
    auteur: "Ruth la Moabite",
    optionsAuteur: ["Ruth la Moabite", "La reine Esther", "Marie de Béthanie", "Sara femme d'Abraham"],
    contexte: "Ruth refuse d'abandonner sa belle-mère Naomi veuve et choisit de s'attacher au Dieu d'Israël.",
    optionsContexte: [
      "Ruth refuse d'abandonner sa belle-mère Naomi veuve et choisit de s'attacher au Dieu d'Israël.",
      "Esther s'adresse au roi Assuérus avant le festin.",
      "Débora encourage Barak avant le combat."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-5",
    citation: "Suis-je le gardien de mon frère ?",
    ref: "Genèse 4:9",
    auteur: "Caïn",
    optionsAuteur: ["Caïn", "Ésaü", "Les frères de Joseph", "Absalom"],
    contexte: "Réponse cynique et mensongère de Caïn à Dieu juste après avoir tué son frère Abel par jalousie.",
    optionsContexte: [
      "Réponse cynique et mensongère de Caïn à Dieu juste après avoir tué son frère Abel par jalousie.",
      "Question posée par Joseph à ses frères en Égypte.",
      "Parole de David veillant sur les brebis de son père."
    ],
    isAdversaryOrMistaken: true,
    alerteDiscernement: "Parole d'un cœur endurci : la Bible montre ici la fuite devant la responsabilité, à l'opposé de l'amour fraternel."
  },
  {
    id: "ws-6",
    citation: "Moi et ma maison, nous servirons l'Éternel.",
    ref: "Josué 24:15",
    auteur: "Josué",
    optionsAuteur: ["Josué", "Le roi David", "Le prophète Samuel", "Néhémie"],
    contexte: "À Sichem, avant sa mort, Josué appelle tout Israël à choisir résolument qui il veut servir.",
    optionsContexte: [
      "À Sichem, avant sa mort, Josué appelle tout Israël à choisir résolument qui il veut servir.",
      "Avant la construction de l'arche par Noé.",
      "Pendant la reconstruction des murailles de Jérusalem."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-7",
    citation: "Si je dois périr, je périrai.",
    ref: "Esther 4:16",
    auteur: "La reine Esther",
    optionsAuteur: ["La reine Esther", "Daniel devant les lions", "Étienne devant le conseil", "Anne mère de Samuel"],
    contexte: "Après trois jours de jeûne, Esther décide de paraître devant le roi sans y être appelée pour sauver son peuple.",
    optionsContexte: [
      "Après trois jours de jeûne, Esther décide de paraître devant le roi sans y être appelée pour sauver son peuple.",
      "Rahab cache les espions à Jéricho.",
      "Marie reçoit l'annonce de l'ange Gabriel."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-8",
    citation: "Qu'est-ce que la vérité ?",
    ref: "Jean 18:38",
    auteur: "Ponce Pilate",
    optionsAuteur: ["Ponce Pilate", "Le roi Hérode", "Nicodème", "Un philosophe d'Athènes"],
    contexte: "Lors du procès de Jésus, Pilate pose cette question sceptique alors que Celui qui est la Vérité se tient devant lui.",
    optionsContexte: [
      "Lors du procès de Jésus, Pilate pose cette question sceptique alors que Celui qui est la Vérité se tient devant lui.",
      "Nicodème interroge Jésus de nuit sur la nouvelle naissance.",
      "Paul débat sur l'Aréopage à Athènes."
    ],
    isAdversaryOrMistaken: true,
    alerteDiscernement: "Question sceptique d'un juge qui ne cherchait pas vraiment la réponse — alors que Jésus avait déclaré : « Je suis le chemin, la vérité, et la vie » (Jean 14:6)."
  },
  {
    id: "ws-9",
    citation: "Mon Seigneur et mon Dieu !",
    ref: "Jean 20:28",
    auteur: "L'apôtre Thomas",
    optionsAuteur: ["L'apôtre Thomas", "Simon Pierre", "Le centenier romain", "L'apôtre Jean"],
    contexte: "Huit jours après Pâques, Jésus ressuscité apparaît à Thomas qui confesse pleinement sa divinité.",
    optionsContexte: [
      "Huit jours après Pâques, Jésus ressuscité apparaît à Thomas qui confesse pleinement sa divinité.",
      "Marie-Madeleine reconnaît Jésus près du tombeau.",
      "Nathanaël rencontre Jésus sous le figuier."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-10",
    citation: "Parle, car ton serviteur écoute.",
    ref: "1 Samuel 3:10",
    auteur: "Le jeune Samuel",
    optionsAuteur: ["Le jeune Samuel", "Le jeune David", "Le prophète Élisée", "Timothée"],
    contexte: "La nuit dans le temple de Silo, guidé par le sacrificateur Éli, le jeune Samuel répond à l'appel de l'Éternel.",
    optionsContexte: [
      "La nuit dans le temple de Silo, guidé par le sacrificateur Éli, le jeune Samuel répond à l'appel de l'Éternel.",
      "Élie écoute le murmure doux et léger à Horeb.",
      "Salomon prie en songe à Gabaon."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-11",
    citation: "À Dieu ne plaise, Seigneur ! Cela ne t'arrivera pas.",
    ref: "Matthieu 16:22",
    auteur: "Pierre (reprenant Jésus)",
    optionsAuteur: ["Pierre (reprenant Jésus)", "Judas Iscariot", "Le souverain sacrificateur", "Jean le disciple"],
    contexte: "Jésus annonce ses souffrances et sa croix ; Pierre s'y oppose selon une pensée humaine, et Jésus le reprend fermement.",
    optionsContexte: [
      "Jésus annonce ses souffrances et sa croix ; Pierre s'y oppose selon une pensée humaine, et Jésus le reprend fermement.",
      "Pierre défend Jésus dans le jardin de Gethsémané.",
      "Les disciples veulent empêcher Jésus de traverser la Samarie."
    ],
    isAdversaryOrMistaken: true,
    alerteDiscernement: "Même un disciple sincère peut avoir des pensées humaines opposées au plan de Dieu : Jésus lui répond « Tes pensées ne sont pas les pensées de Dieu, mais celles des hommes »."
  },
  {
    id: "ws-12",
    citation: "Il faut qu'il croisse, et que je diminue.",
    ref: "Jean 3:30",
    auteur: "Jean-Baptiste",
    optionsAuteur: ["Jean-Baptiste", "L'apôtre Paul", "Barnabas", "Moïse parlant de Josué"],
    contexte: "Les disciples de Jean s'inquiètent que tous aillent vers Jésus ; Jean-Baptiste se réjouit humblement de la gloire de Christ.",
    optionsContexte: [
      "Les disciples de Jean s'inquiètent que tous aillent vers Jésus ; Jean-Baptiste se réjouit humblement de la gloire de Christ.",
      "Paul écrit à Timothée depuis sa prison à Rome.",
      "Élie s'adresse à Élisée avant d'être enlevé."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-13",
    citation: "J'ai combattu le bon combat, j'ai achevé la course, j'ai gardé la foi.",
    ref: "2 Timothée 4:7",
    auteur: "L'apôtre Paul",
    optionsAuteur: ["L'apôtre Paul", "Le roi David", "L'apôtre Pierre", "Job à la fin de ses épreuves"],
    contexte: "Dans sa dernière lettre avant son martyre, Paul encourage son fils spirituel Timothée à rester fidèle jusqu'au bout.",
    optionsContexte: [
      "Dans sa dernière lettre avant son martyre, Paul encourage son fils spirituel Timothée à rester fidèle jusqu'au bout.",
      "Paul prêche sur la place publique de Corinthe.",
      "Étienne prie juste avant sa lapidation."
    ],
    isAdversaryOrMistaken: false
  },
  {
    id: "ws-14",
    citation: "Tout est accompli.",
    ref: "Jean 19:30",
    auteur: "Jésus-Christ sur la croix",
    optionsAuteur: ["Jésus-Christ sur la croix", "Moïse sur le mont Nébo", "L'ange de l'Apocalypse", "Salomon au temple"],
    contexte: "Cri de victoire de Jésus à Golgotha : l'œuvre complète de la rédemption pour nos péchés est parfaitement achevée.",
    optionsContexte: [
      "Cri de victoire de Jésus à Golgotha : l'œuvre complète de la rédemption pour nos péchés est parfaitement achevée.",
      "Parole de Jésus après la multiplication des pains.",
      "Annonce de l'ange Gabriel à Zacharie."
    ],
    isAdversaryOrMistaken: false
  }
];

/* ============================================================================
   4. LE BOUCLIER DE LA FOI — « Il est écrit… » (Matthieu 4 / Éphésiens 6)
   ============================================================================ */
export const FAITH_SHIELD_SCENARIOS = [
  {
    id: "sh-1",
    domaine: "Inquiétude & Avenir",
    situation: "Les factures s'accumulent et l'avenir te paraît sombre. L'angoisse t'empêche de dormir ce soir. Quelle parole biblique brandir comme bouclier ?",
    correctIndex: 0,
    options: [
      {
        label: "Décharger mon souci sur Dieu et prier avec reconnaissance",
        ref: "Philippiens 4:6-7",
        verset: "Ne vous inquiétez de rien ; mais en toute chose faites connaître vos besoins à Dieu par des prières et des supplications, avec des actions de grâces."
      },
      {
        label: "Me replier sur moi-même en disant que personne ne peut comprendre",
        ref: "Attitude humaine",
        verset: "L'isolement nourrit la crainte au lieu de la paix de Christ."
      },
      {
        label: "Emprunter sans réfléchir en promettant ce que je ne peux tenir",
        ref: "Proverbes 22:7 (avertissement)",
        verset: "La Bible encourage plutôt la sagesse, la prière et le conseil fraternel."
      },
      {
        label: "Ne plus prier tant que ma situation matérielle n'est pas réglée",
        ref: "Attitude humaine",
        verset: "C'est précisément dans l'épreuve que la communion avec Dieu nous soutient."
      }
    ],
    application: "Transforme chaque sujet d'inquiétude en sujet précis de prière, et remercie déjà Dieu pour sa fidélité passée."
  },
  {
    id: "sh-2",
    domaine: "Pardon & Offense",
    situation: "Un proche ou un frère de l'église t'a blessé par des paroles injustes. L'amertume monte dans ton cœur. Comment répondre selon la Parole ?",
    correctIndex: 1,
    options: [
      {
        label: "Raconter sa faute à plusieurs personnes pour me faire justice",
        ref: "Attitude contraire à Matthieu 18",
        verset: "La médisance divise l'église au lieu de restaurer le frère."
      },
      {
        label: "Choisir le pardon comme Christ m'a pardonné, puis lui parler avec vérité et amour",
        ref: "Éphésiens 4:32",
        verset: "Soyez bons les uns envers les autres, compatissants, vous pardonnant réciproquement, comme Dieu vous a pardonné en Christ."
      },
      {
        label: "Couper définitivement tout contact en gardant rancune",
        ref: "Attitude humaine",
        verset: "L'amertume est une racine qui trouble le cœur (Hébreux 12:15)."
      },
      {
        label: "Attendre qu'il souffre à son tour pour comprendre ce que j'ai ressenti",
        ref: "Contraire à Romains 12:19",
        verset: "La vengeance appartient au Seigneur seul."
      }
    ],
    application: "Prie par nom pour la personne qui t'a offensé ; le pardon libère d'abord ton propre cœur devant Dieu."
  },
  {
    id: "sh-3",
    domaine: "Tentation & Compromis",
    situation: "Au travail ou dans tes études, on te propose une petite fraude « que tout le monde fait » pour gagner facilement de l'argent ou réussir.",
    correctIndex: 2,
    options: [
      {
        label: "Accepter une seule fois en promettant de donner une partie à l'église",
        ref: "Contraire à 1 Samuel 15:22",
        verset: "L'obéissance vaut mieux que les sacrifices."
      },
      {
        label: "Fermer les yeux tant que personne ne me voit",
        ref: "Contraire à Proverbes 15:3",
        verset: "Les yeux de l'Éternel sont en tout lieu."
      },
      {
        label: "Refuser avec intégrité en sachant que Dieu prépare une issue et honore la droiture",
        ref: "1 Corinthiens 10:13",
        verset: "Dieu, qui est fidèle, ne permettra pas que vous soyez tentés au delà de vos forces ; mais avec la tentation il préparera aussi le moyen d'en sortir."
      },
      {
        label: "Me justifier en disant que la vie est dure aujourd'hui",
        ref: "Attitude humaine",
        verset: "Les circonstances difficiles ne transforment pas le mal en bien."
      }
    ],
    application: "Mieux vaut peu avec la crainte de l'Éternel qu'un grand trésor avec le trouble (Proverbes 15:16)."
  },
  {
    id: "sh-4",
    domaine: "Découragement & Fatigue",
    situation: "Tu sers Dieu et ta famille fidèlement, mais tu te sens épuisé et tu as l'impression que tes efforts ne portent aucun fruit visible.",
    correctIndex: 0,
    options: [
      {
        label: "Persévérer en m'appuyant sur la promesse que Dieu fait croître au temps convenable",
        ref: "Galates 6:9",
        verset: "Ne nous lassons pas de faire le bien ; car nous moissonnerons au temps convenable, si nous ne nous relâchons pas."
      },
      {
        label: "Tout arrêter immédiatement puisque les hommes ne me remercient pas",
        ref: "Attitude humaine",
        verset: "C'est le Seigneur Christ que nous servons (Colossiens 3:24)."
      },
      {
        label: "Me comparer aux autres pour voir qui fait le moins d'efforts",
        ref: "Attitude humaine",
        verset: "La comparaison tue la joie du service."
      },
      {
        label: "Travailler deux fois plus sans prendre de temps de repos ni de prière",
        ref: "Contraire à Marc 6:31",
        verset: "Jésus Lui-même invitait ses disciples à se reposer un peu à l'écart."
      }
    ],
    application: "Remets les fruits entre les mains du Seigneur et viens te reposer auprès de Lui (Matthieu 11:28)."
  },
  {
    id: "sh-5",
    domaine: "Colère & Paroles vives",
    situation: "Une discussion familiale s'envenime et une réplique blessante te brûle les lèvres. Quelle épée de l'Esprit dégainer sur-le-champ ?",
    correctIndex: 3,
    options: [
      {
        label: "Crier plus fort pour avoir absolument le dernier mot",
        ref: "Attitude humaine",
        verset: "La colère de l'homme n'accomplit pas la justice de Dieu (Jacques 1:20)."
      },
      {
        label: "Rappeler toutes les erreurs passées de l'autre personne",
        ref: "Contraire à 1 Corinthiens 13:5",
        verset: "La charité ne soupçonne point le mal et ne tient pas compte des torts."
      },
      {
        label: "Claquer la porte sans jamais reparler du problème",
        ref: "Attitude humaine",
        verset: "Le silence rancunier laisse le soleil se coucher sur la colère."
      },
      {
        label: "Répondre avec douceur et être prompt à écouter, lent à parler",
        ref: "Proverbes 15:1",
        verset: "Une réponse douce calme la fureur, mais une parole dure excite la colère."
      }
    ],
    application: "Fais une pause de 5 secondes pour prier intérieurement avant de répondre : une parole douce désarme la dispute."
  },
  {
    id: "sh-6",
    domaine: "Peur & Insécurité",
    situation: "Une mauvaise nouvelle médicale ou une menace sur ta stabilité te remplit de frayeur. Quelle vérité de Dieu proclamer ?",
    correctIndex: 1,
    options: [
      {
        label: "Imaginer le pire scénario toute la journée pour me préparer",
        ref: "Attitude humaine",
        verset: "Ruminer la peur affaiblit la foi."
      },
      {
        label: "M'appuyer sur la présence fidèle de Dieu qui tient ma main droite",
        ref: "Ésaïe 41:10",
        verset: "Ne crains rien, car je suis avec toi ; ne promène pas des regards inquiets, car je suis ton Dieu ; je te fortifie, je viens à ton secours, je te soutiens de ma droite triomphante."
      },
      {
        label: "Chercher des protections occultes ou des superstitions « au cas où »",
        ref: "Contraire à Deutéronome 18:10-13",
        verset: "Le secours du croyant est exclusivement en l'Éternel."
      },
      {
        label: "Cacher ma peur à l'église de crainte de paraître faible",
        ref: "Contraire à Jacques 5:16",
        verset: "Priez les uns pour les autres afin que vous soyez guéris."
      }
    ],
    application: "Relis Ésaïe 41:10 à voix haute et demande à un frère ou à ton pasteur de prier avec toi."
  },
  {
    id: "sh-7",
    domaine: "Orgueil & Jalousie",
    situation: "Un ami reçoit une bénédiction ou une promotion que tu attendais depuis longtemps. Une pointe de jalousie surgit.",
    correctIndex: 2,
    options: [
      {
        label: "Minimiser son succès en disant qu'il a simplement eu de la chance",
        ref: "Attitude humaine",
        verset: "L'envie est la carie des os (Proverbes 14:30)."
      },
      {
        label: "M'éloigner de lui parce que sa joie me dérange",
        ref: "Attitude humaine",
        verset: "L'amour véritable ne nourrit pas l'envie."
      },
      {
        label: "Me réjouir sincèrement avec lui et bénir Dieu pour ses grâces",
        ref: "Romains 12:15",
        verset: "Réjouissez-vous avec ceux qui se réjouissent ; pleurez avec ceux qui pleurent."
      },
      {
        label: "Accuser Dieu d'être injuste envers moi",
        ref: "Attitude humaine",
        verset: "Les temps de Dieu sont parfaits pour chacun de ses enfants."
      }
    ],
    application: "Félicite sincèrement ton frère ou ta sœur aujourd'hui : la gratitude étouffe la jalousie."
  },
  {
    id: "sh-8",
    domaine: "Culpabilité & Chute",
    situation: "Tu viens de pécher et l'accusateur te murmure : « C'est fini, Dieu ne veut plus de toi, n'ose même plus prier. »",
    correctIndex: 0,
    options: [
      {
        label: "Venir humblement confesser ma faute à Dieu qui pardonne et purifie",
        ref: "1 Jean 1:9",
        verset: "Si nous confessons nos péchés, il est fidèle et juste pour nous les pardonner, et pour nous purifier de toute iniquité."
      },
      {
        label: "Fuir l'église et la prière pendant plusieurs semaines pour me punir",
        ref: "Piège de l'ennemi",
        verset: "S'éloigner du Médecin quand on est blessé aggrave la chute."
      },
      {
        label: "Prétendre que ce n'est pas grave et ne pas reconnaître mon tort",
        ref: "Contraire à Proverbes 28:13",
        verset: "Celui qui cache ses transgressions ne prospère point."
      },
      {
        label: "Accuser les autres d'être responsables de ma faute",
        ref: "Attitude d'Adam en Genèse 3",
        verset: "La vraie restauration commence par la vérité devant Dieu."
      }
    ],
    application: "La conviction de l'Esprit te rapproche toujours de la croix ; la condamnation qui t'éloigne de Dieu ne vient pas de Lui (Romains 8:1)."
  },
  {
    id: "sh-9",
    domaine: "Choix important & Sagesse",
    situation: "Tu dois prendre une décision majeure (mariage, travail, déménagement) et tu hésites entre plusieurs chemins.",
    correctIndex: 3,
    options: [
      {
        label: "Décider sur un coup de tête selon mon émotion du moment",
        ref: "Attitude humaine",
        verset: "Les projets précipités manquent de discernement."
      },
      {
        label: "Suivre aveuglément l'avis de la majorité sans consulter la Bible",
        ref: "Attitude humaine",
        verset: "Le monde ne partage pas les critères du Royaume."
      },
      {
        label: "Ne jamais rien décider par peur de me tromper",
        ref: "Attitude humaine",
        verset: "La paralysie n'est pas la foi."
      },
      {
        label: "Demander la sagesse à Dieu avec foi et chercher des conseillers spirituels mûrs",
        ref: "Jacques 1:5",
        verset: "Si quelqu'un d'entre vous manque de sagesse, qu'il la demande à Dieu, qui donne à tous simplement et sans reproche, et elle lui sera donnée."
      }
    ],
    application: "Allie prière, lecture de la Parole et conseil d'anciens fidèles (Proverbes 15:22)."
  },
  {
    id: "sh-10",
    domaine: "Pression sociale & Foi",
    situation: "Des amis se moquent de ta foi en Jésus ou te poussent à renier tes convictions pour être accepté dans le groupe.",
    correctIndex: 1,
    options: [
      {
        label: "Cacher complètement que je suis chrétien pour éviter les remarques",
        ref: "Avertissement de Marc 8:38",
        verset: "Nous sommes appelés à ne pas avoir honte de l'Évangile."
      },
      {
        label: "Rendre témoignage avec respect et douceur sans rougir de l'Évangile",
        ref: "Romains 1:16",
        verset: "Car je n'ai point honte de l'Évangile : c'est une puissance de Dieu pour le salut de quiconque croit."
      },
      {
        label: "Les insulter en retour pour prouver que j'ai raison",
        ref: "Contraire à 1 Pierre 3:15",
        verset: "Rendez raison de votre espérance avec douceur et respect."
      },
      {
        label: "Participer à leurs excès pour prouver que je suis « ouvert »",
        ref: "Contraire à Romains 12:2",
        verset: "Ne vous conformez pas au siècle présent."
      }
    ],
    application: "La fermeté pleine de douceur touche souvent les cœurs bien plus profondément que les disputes."
  },
  {
    id: "sh-11",
    domaine: "Solitude & Rejet",
    situation: "Tu te sens incompris ou abandonné par des personnes sur qui tu comptais beaucoup.",
    correctIndex: 2,
    options: [
      {
        label: "Conclure que ma vie n'a aucune valeur",
        ref: "Mensonge de l'ennemi",
        verset: "Tu as été racheté à un grand prix par Christ."
      },
      {
        label: "Me fermer à toute nouvelle amitié fraternelle",
        ref: "Attitude humaine",
        verset: "Dieu nous a créés pour la communion fraternelle."
      },
      {
        label: "Me reposer sur la promesse indéfectible de la présence du Seigneur",
        ref: "Hébreux 13:5",
        verset: "Car Dieu lui-même a dit : Je ne te délaisserai point, et je ne t'abandonnerai point."
      },
      {
        label: "Chercher à plaire à tout prix en sacrifiant mes principes",
        ref: "Attitude humaine",
        verset: "L'approbation de Dieu surpasse celle des hommes."
      }
    ],
    application: "Même si les appuis humains faiblissent, le Seigneur demeure présent ; rapproche-toi aussi de la communauté locale."
  },
  {
    id: "sh-12",
    domaine: "Générosité & Service",
    situation: "Tu remarques un voisin ou un frère dans le besoin réel alors que tu as juste de quoi partager un peu.",
    correctIndex: 0,
    options: [
      {
        label: "Partager avec joie ce que je peux, confiant que Dieu aime celui qui donne avec joie",
        ref: "2 Corinthiens 9:7",
        verset: "Que chacun donne comme il l'a résolu en son cœur, sans tristesse ni contrainte ; car Dieu aime celui qui donne avec joie."
      },
      {
        label: "Me dire que je l'aiderai seulement quand je serai très riche",
        ref: "Attitude humaine",
        verset: "La veuve de l'Évangile a honoré Dieu par sa fidélité dans le peu."
      },
      {
        label: "Aider uniquement si tout le monde me voit et m'applaudit",
        ref: "Contraire à Matthieu 6:3",
        verset: "Que ta main gauche ne sache pas ce que fait ta droite."
      },
      {
        label: "Lui souhaiter simplement bon courage sans rien faire alors que je peux l'aider",
        ref: "Avertissement de Jacques 2:15-16",
        verset: "La foi vivante s'exprime concrètement par l'amour."
      }
    ],
    application: "Un petit geste concret fait au nom de Jésus est précieux aux yeux du Père (Matthieu 10:42)."
  }
];

/* ============================================================================
   5. L'ATELIER DES PARABOLES — Décoder les symboles du Royaume
   ============================================================================ */
export const PARABLES_WORKSHOP_ITEMS = [
  {
    id: "par-semeur",
    titre: "La Parabole du Semeur",
    ref: "Matthieu 13:3-23",
    versetCle: "Celui qui a reçu la semence dans la bonne terre, c'est celui qui entend la parole et la comprend ; il porte du fruit, et un grain en donne cent, un autre soixante, un autre trente.",
    pairs: [
      { id: "s1", symbole: "🌱 La semence", sens: "La Parole de Dieu annoncée aux cœurs" },
      { id: "s2", symbole: "🪨 Les endroits pierreux", sens: "Joie rapide mais sans racine, qui succombe à la tribulation" },
      { id: "s3", symbole: "🌿 Les épines", sens: "Les soucis du siècle et la séduction des richesses qui étouffent la Parole" },
      { id: "s4", symbole: "🌾 La bonne terre", sens: "Le cœur qui écoute, comprend et porte un fruit durable" }
    ],
    questionRoyaume: "Quelle vérité centrale Jésus révèle-t-Il sur l'écoute de la Parole ?",
    optionsRoyaume: [
      "La qualité du fruit dépend de l'état de notre cœur qui reçoit et garde la Parole.",
      "Seuls les savants peuvent comprendre la Bible.",
      "La Parole ne doit être annoncée qu'aux personnes déjà parfaites."
    ],
    correctRoyaumeIndex: 0
  },
  {
    id: "par-prodigue",
    titre: "Le Fils Prodigue",
    ref: "Luc 15:11-32",
    versetCle: "Car mon fils que voici était mort, et il est revenu à la vie ; il était perdu, et il est retrouvé.",
    pairs: [
      { id: "p1", symbole: "🏃 Le père qui court", sens: "L'amour miséricordieux de Dieu qui accueille le pécheur repentant" },
      { id: "p2", symbole: "🏜️ Le pays éloigné", sens: "La vie loin de Dieu qui mène au vide et à la disette spirituelle" },
      { id: "p3", symbole: "🧥 La plus belle robe & l'anneau", sens: "La restauration complète de la dignité d'enfant de Dieu" },
      { id: "p4", symbole: "😠 Le fils aîné indigné", sens: "L'orgueil religieux qui oublie la grâce gratuite du Père" }
    ],
    questionRoyaume: "Que révèle cette parabole sur le cœur de Dieu le Père ?",
    optionsRoyaume: [
      "Dieu attend que nous remboursions d'abord toutes nos fautes avant de nous accueillir.",
      "Dieu se réjouit intensément dès qu'un pécheur revient à Lui dans la repentance.",
      "Seuls ceux qui ne se sont jamais égarés méritent le festin du Royaume."
    ],
    correctRoyaumeIndex: 1
  },
  {
    id: "par-samaritain",
    titre: "Le Bon Samaritain",
    ref: "Luc 10:25-37",
    versetCle: "Lequel de ces trois te semble avoir été le prochain de celui qui était tombé au milieu des brigands ? C'est celui qui a exercé la miséricorde envers lui. Va, et toi, fais de même.",
    pairs: [
      { id: "bs1", symbole: "🛣️ L'homme laissé à demi mort", sens: "Notre prochain blessé et vulnérable sur notre route" },
      { id: "bs2", symbole: "🚶 Le sacrificateur et le Lévite", sens: "Une religion de surface qui passe outre sans compassion" },
      { id: "bs3", symbole: "🩹 L'huile, le vin et l'hôtellerie", sens: "L'amour concret qui prend soin, coûte du temps et des ressources" },
      { id: "bs4", symbole: "🤝 Le Samaritain étranger", sens: "Celui qui aime au-delà des barrières ethniques et culturelles" }
    ],
    questionRoyaume: "Quelle vérité pratique Jésus enseigne-t-Il sur le « prochain » ?",
    optionsRoyaume: [
      "Mon prochain est uniquement quelqu'un de ma famille ou de mon quartier.",
      "Aimer son prochain se prouve par une miséricorde active envers toute personne dans le besoin.",
      "Il suffit d'avoir de bons sentiments sans agir."
    ],
    correctRoyaumeIndex: 1
  },
  {
    id: "par-talents",
    titre: "La Parabole des Talents",
    ref: "Matthieu 25:14-30",
    versetCle: "C'est bien, bon et fidèle serviteur ; tu as été fidèle en peu de chose, je te confierai beaucoup ; entre dans la joie de ton maître.",
    pairs: [
      { id: "t1", symbole: "👑 Le maître qui part et revient", sens: "Christ qui confie son œuvre et reviendra demander compte" },
      { id: "t2", symbole: "🪙 Les talents confiés (5, 2, 1)", sens: "Les dons, grâces et responsabilités que Dieu confie à chacun" },
      { id: "t3", symbole: "📈 Les serviteurs fidèles", sens: "Ceux qui mettent leurs dons au service du Royaume avec foi" },
      { id: "t4", symbole: "🕳️ Le talent enfoui dans la terre", sens: "La crainte stérile et la paresse qui refusent de servir Dieu" }
    ],
    questionRoyaume: "Sur quoi le Maître récompense-t-Il ses serviteurs ?",
    optionsRoyaume: [
      "Sur la fidélité à faire fructifier ce qu'Il a confié à chacun selon sa capacité.",
      "Uniquement sur le nombre de talents reçus au départ.",
      "Sur le fait de cacher ses dons pour ne jamais prendre de risque."
    ],
    correctRoyaumeIndex: 0
  },
  {
    id: "par-vierges",
    titre: "Les Dix Vierges",
    ref: "Matthieu 25:1-13",
    versetCle: "Veillez donc, puisque vous ne savez ni le jour, ni l'heure.",
    pairs: [
      { id: "v1", symbole: "💍 L'époux qui arrive à minuit", sens: "Le retour glorieux et inattendu de Jésus-Christ" },
      { id: "v2", symbole: "🪔 Les lampes allumées", sens: "Le témoignage visible du croyant dans la nuit du monde" },
      { id: "v3", symbole: "🫒 La réserve d'huile", sens: "La communion personnelle et persévérante avec l'Esprit de Dieu" },
      { id: "v4", symbole: "🚪 La porte fermée", sens: "L'urgence de se préparer aujourd'hui, car la foi ne s'emprunte pas" }
    ],
    questionRoyaume: "Quel appel pressant Jésus adresse-t-Il à son Église ?",
    optionsRoyaume: [
      "On peut toujours compter sur la foi de ses parents au dernier moment.",
      "Veiller et entretenir chaque jour une relation vivante avec Christ en attendant son retour.",
      "Calculer la date exacte du retour du Seigneur."
    ],
    correctRoyaumeIndex: 1
  },
  {
    id: "par-brebis",
    titre: "La Brebis Perdue",
    ref: "Luc 15:4-7",
    versetCle: "De même, je vous le dis, il y aura plus de joie dans le ciel pour un seul pécheur qui se repent, que pour quatre-vingt-dix-neuf justes qui n'ont pas besoin de repentance.",
    pairs: [
      { id: "b1", symbole: "🐑 Les 99 brebis", sens: "Le troupeau déjà en sécurité dans la bergerie" },
      { id: "b2", symbole: "🧭 La brebis égarée", sens: "Chaque âme unique qui s'est éloignée de Dieu" },
      { id: "b3", symbole: "🛡️ Le berger qui cherche", sens: "Jésus le Bon Berger venu chercher et sauver ce qui était perdu" },
      { id: "b4", symbole: "🎉 La joie partagée avec les amis", sens: "La célébration céleste lorsqu'une seule âme revient à Dieu" }
    ],
    questionRoyaume: "Quelle valeur a chaque personne aux yeux de Jésus ?",
    optionsRoyaume: [
      "Chaque âme a un prix infini : le Bon Berger la cherche personnellement jusqu'à la trouver.",
      "Une seule brebis perdue ne compte pas face à un grand groupe.",
      "La brebis doit retrouver seule son chemin sans aide."
    ],
    correctRoyaumeIndex: 0
  },
  {
    id: "par-pharisien",
    titre: "Le Pharisien et le Publicain",
    ref: "Luc 18:9-14",
    versetCle: "Car quiconque s'élève sera abaissé, et celui qui s'abaisse sera élevé.",
    pairs: [
      { id: "ph1", symbole: "🏛️ Le pharisien vantant ses œuvres", sens: "La propre justice qui se croit supérieure aux autres" },
      { id: "ph2", symbole: "🙏 Le publicain se frappant la poitrine", sens: "L'humilité véritable qui crie : « O Dieu, sois apaisé envers moi »" },
      { id: "ph3", symbole: "⚖️ Rentrer justifié", sens: "Recevoir le pardon et la justice de Dieu par grâce, non par orgueil" },
      { id: "ph4", symbole: "📉 S'élever / s'abaisser", sens: "Le renversement du Royaume où Dieu résiste aux orgueilleux et fait grâce aux humbles" }
    ],
    questionRoyaume: "Quelle prière Dieu exauce-t-Il et justifie-t-Il ?",
    optionsRoyaume: [
      "La prière longue qui énumère toutes nos qualités devant Dieu.",
      "La prière humble et sincère qui reconnaît son besoin absolu de la miséricorde divine.",
      "La prière qui critique les péchés des voisins."
    ],
    correctRoyaumeIndex: 1
  },
  {
    id: "par-roc",
    titre: "La Maison sur le Roc",
    ref: "Matthieu 7:24-27",
    versetCle: "C'est pourquoi, quiconque entend ces paroles que je dis et les met en pratique, sera semblable à un homme prudent qui a bâti sa maison sur le roc.",
    pairs: [
      { id: "r1", symbole: "🪨 Le roc solide", sens: "L'obéissance concrète aux paroles de Jésus-Christ" },
      { id: "r2", symbole: "🏖️ Le sable mouvant", sens: "Écouter la Parole sans jamais la mettre en pratique" },
      { id: "r3", symbole: "⛈️ La pluie, les torrents et les vents", sens: "Les tempêtes de la vie et le jugement qui éprouvent notre fondation" },
      { id: "r4", symbole: "🏠 La maison qui ne tombe point", sens: "La vie du disciple affermie en Christ au milieu des épreuves" }
    ],
    questionRoyaume: "Qu'est-ce qui distingue le bâtisseur prudent de l'insensé ?",
    optionsRoyaume: [
      "Le prudent évite toutes les tempêtes dans sa vie.",
      "Tous deux entendent la Parole et affrontent la tempête, mais le prudent la met en pratique.",
      "Le prudent construit une maison beaucoup plus grande."
    ],
    correctRoyaumeIndex: 1
  }
];

/* ============================================================================
   6. L'ATLAS DU PÈLERIN — Géographie Biblique Interactive (3 cartes, 18 lieux)
   Coordonnées normalisées en % (x: 10..90, y: 12..88) sur carte SVG stylisée
   ============================================================================ */
export const BIBLE_ATLAS_REGIONS = [
  {
    id: "atlas-at",
    titre: "De l'Égypte à la Terre Promise",
    sousTitre: "Ancien Testament — Exode, Rois & Prophètes",
    palette: { mer: "#0ea5e9", terre: "#fef3c7", relief: "#d97706" },
    locations: [
      {
        id: "mer-rouge",
        nom: "Mer Rouge",
        x: 24,
        y: 74,
        indice: "Où Dieu a-t-Il fendu les eaux pour faire passer Israël à sec et le délivrer de l'armée de Pharaon ?",
        ref: "Exode 14:21-22",
        verset: "Les enfants d'Israël entrèrent au milieu de la mer à sec, et les eaux formaient comme une muraille à leur droite et à leur gauche."
      },
      {
        id: "mont-sinai",
        nom: "Mont Sinaï",
        x: 34,
        y: 84,
        indice: "Sur quelle montagne l'Éternel a-t-Il donné à Moïse les tables des Dix Commandements ?",
        ref: "Exode 19:20",
        verset: "L'Éternel descendit sur la montagne de Sinaï, sur le sommet de la montagne ; l'Éternel appela Moïse sur le sommet de la montagne."
      },
      {
        id: "jericho",
        nom: "Jéricho",
        x: 68,
        y: 48,
        indice: "Quelle ville fortifiée vit ses murailles s'écrouler après sept jours de marche et le son des trompettes sous Josué ?",
        ref: "Josué 6:20",
        verset: "Le peuple poussa un grand cri, et la muraille s'écroula ; le peuple monta dans la ville, chacun devant soi."
      },
      {
        id: "mont-carmel",
        nom: "Mont Carmel",
        x: 56,
        y: 22,
        indice: "Sur quelle montagne le prophète Élie a-t-il affronté les prophètes de Baal et vu le feu de l'Éternel descendre du ciel ?",
        ref: "1 Rois 18:38-39",
        verset: "Et le feu de l'Éternel tomba... Quand tout le peuple vit cela, ils tombèrent sur leur visage et dirent : C'est l'Éternel qui est Dieu !"
      },
      {
        id: "bethleem",
        nom: "Bethléhem",
        x: 59,
        y: 57,
        indice: "Dans quelle petite cité de Juda naquirent le roi David puis le Messie Jésus, selon Michée ?",
        ref: "1 Samuel 16:1 / Michée 5:1",
        verset: "Et toi, Bethléhem Éphrata, petite entre les milliers de Juda, de toi sortira pour moi celui qui dominera sur Israël."
      },
      {
        id: "jerusalem-at",
        nom: "Jérusalem",
        x: 60,
        y: 44,
        indice: "Dans quelle ville David établit-il la capitale et Salomon bâtit-il le Temple de l'Éternel ?",
        ref: "Psaume 122:1-2",
        verset: "Je suis dans la joie quand on me dit : Allons à la maison de l'Éternel ! Nos pieds s'arrêtent dans tes portes, Jérusalem !"
      }
    ]
  },
  {
    id: "atlas-jesus",
    titre: "Sur les pas de Jésus",
    sousTitre: "Évangiles — Galilée, Samarie & Judée",
    palette: { mer: "#0284c7", terre: "#ecfdf5", relief: "#159447" },
    locations: [
      {
        id: "nazareth",
        nom: "Nazareth",
        x: 42,
        y: 28,
        indice: "Dans quelle bourgade de Galilée l'ange Gabriel visita-t-il Marie et Jésus grandit-Il ?",
        ref: "Luc 2:51-52",
        verset: "Puis il descendit avec eux pour aller à Nazareth, et il leur était soumis... Et Jésus croissait en sagesse, en stature, et en grâce."
      },
      {
        id: "capernaum",
        nom: "Capernaüm",
        x: 68,
        y: 18,
        indice: "Quelle ville au bord du lac devint le centre du ministère de Jésus en Galilée (guérison du paralytique descendu par le toit) ?",
        ref: "Marc 2:1",
        verset: "Quelques jours après, Jésus revint à Capernaüm. On apprit qu'il était à la maison."
      },
      {
        id: "mer-galilee",
        nom: "Mer de Galilée",
        x: 72,
        y: 31,
        indice: "Sur quelles eaux Jésus a-t-Il calmé la tempête et marché vers ses disciples en pleine nuit ?",
        ref: "Marc 4:39",
        verset: "S'étant réveillé, il menaça le vent, et dit à la mer : Silence ! tais-toi ! Et le vent cessa, et il y eut un grand calme."
      },
      {
        id: "samarie",
        nom: "Sychar (Samarie)",
        x: 48,
        y: 50,
        indice: "Près du puits de Jacob, dans quelle région Jésus offrit-Il « l'eau vive » à une femme venue puiser à midi ?",
        ref: "Jean 4:14",
        verset: "Mais celui qui boira de l'eau que je lui donnerai n'aura jamais soif, et l'eau que je lui donnerai deviendra en lui une source d'eau qui jaillira jusque dans la vie éternelle."
      },
      {
        id: "bethanie",
        nom: "Béthanie",
        x: 66,
        y: 73,
        indice: "Dans quel village proche de Jérusalem Jésus a-t-Il ressuscité son ami Lazare après quatre jours au tombeau ?",
        ref: "Jean 11:25",
        verset: "Jésus lui dit : Je suis la résurrection et la vie. Celui qui croit en moi vivra, quand même il serait mort."
      },
      {
        id: "golgotha",
        nom: "Jérusalem (Golgotha)",
        x: 47,
        y: 78,
        indice: "Où Jésus fut-Il crucifié pour nos péchés avant de ressusciter victorieusement le troisième jour ?",
        ref: "Jean 19:17 / Luc 24:6",
        verset: "Jésus, portant sa croix, arriva au lieu du crâne, qui se nomme en hébreu Golgotha."
      }
    ]
  },
  {
    id: "atlas-actes",
    titre: "Les Voyages de l'Évangile",
    sousTitre: "Actes des Apôtres, Épîtres & Apocalypse",
    palette: { mer: "#1d4ed8", terre: "#eff6ff", relief: "#3b82f6" },
    locations: [
      {
        id: "damas",
        nom: "Damas",
        x: 80,
        y: 74,
        indice: "Sur la route de quelle ville Saul de Tarse rencontra-t-il Jésus ressuscité dans une lumière éclatante ?",
        ref: "Actes 9:3-5",
        verset: "Comme il était en chemin, et qu'il approchait de Damas, tout à coup une lumière venant du ciel resplendit autour de lui."
      },
      {
        id: "antioche",
        nom: "Antioche",
        x: 78,
        y: 54,
        indice: "Dans quelle ville les disciples furent-ils appelés « chrétiens » pour la première fois et envoyés en mission ?",
        ref: "Actes 11:26",
        verset: "Ce fut à Antioche que, pour la première fois, les disciples furent appelés chrétiens."
      },
      {
        id: "philippes",
        nom: "Philippes",
        x: 34,
        y: 22,
        indice: "Dans quelle ville de Macédoine Paul et Silas chantèrent-ils des louanges en prison à minuit avant la conversion du geôlier ?",
        ref: "Actes 16:25 & 31",
        verset: "Vers le milieu de la nuit, Paul et Silas priaient et chantaient les louanges de Dieu... Crois au Seigneur Jésus, et tu seras sauvé, toi et ta famille."
      },
      {
        id: "athenes",
        nom: "Athènes",
        x: 28,
        y: 48,
        indice: "Sur l'Aréopage de quelle cité grecque Paul annonça-t-il le Dieu Créateur à partir d'un autel « Au Dieu inconnu » ?",
        ref: "Actes 17:23",
        verset: "Ce que vous révérez sans le connaître, c'est ce que je vous annonce."
      },
      {
        id: "corinthe",
        nom: "Corinthe",
        x: 20,
        y: 57,
        indice: "À l'église de quelle grande ville portuaire Paul écrivit-il l'hymne célèbre à l'amour (1 Corinthiens 13) ?",
        ref: "1 Corinthiens 13:13",
        verset: "Maintenant donc ces trois choses demeurent : la foi, l'espérance, la charité ; mais la plus grande de ces choses, c'est la charité."
      },
      {
        id: "patmos",
        nom: "Île de Patmos",
        x: 50,
        y: 66,
        indice: "Sur quelle île de la mer Égée l'apôtre Jean fut-il exilé et reçut-il les visions du livre de l'Apocalypse ?",
        ref: "Apocalypse 1:9",
        verset: "Moi Jean, votre frère... j'étais dans l'île appelée Patmos, à cause de la parole de Dieu et du témoignage de Jésus."
      }
    ]
  }
];

/* ============================================================================
   7. GRILLES DES ÉCRITURES — Mots Mêlés & Versets à Trou (9x9 déterministes)
   Mots sans accents (A-Z, <= 8 lettres) pour un placement 100 % net en 9x9
   ============================================================================ */
export const BIBLE_WORDSEARCH_GRIDS = [
  {
    id: "wg-fruit",
    titre: "Le Fruit de l'Esprit",
    ref: "Galates 5:22",
    versetTheme: "Mais le fruit de l'Esprit, c'est l'amour, la joie, la paix, la patience, la bonté, la bénignité, la fidélité, la douceur, la tempérance.",
    size: 9,
    words: [
      { word: "AMOUR", label: "Amour", ref: "1 Jean 4:8", indice: "« Dieu est ______. »" },
      { word: "JOIE", label: "Joie", ref: "Néhémie 8:10", indice: "« La ______ de l'Éternel sera votre force. »" },
      { word: "PAIX", label: "Paix", ref: "Jean 14:27", indice: "« Je vous laisse la ______, je vous donne ma ______. »" },
      { word: "BONTE", label: "Bonté", ref: "Éphésiens 5:9", indice: "« Car le fruit de la lumière consiste en toute sorte de ______, de justice et de vérité. »" },
      { word: "DOUCEUR", label: "Douceur", ref: "Matthieu 5:5", indice: "« Heureux les débonnaires (pleins de ______), car ils hériteront la terre ! »" },
      { word: "FIDELITE", label: "Fidélité", ref: "Lamentations 3:23", indice: "« Que ta ______ est grande ! »" }
    ]
  },
  {
    id: "wg-armure",
    titre: "L'Armure de Dieu",
    ref: "Éphésiens 6:11-18",
    versetTheme: "Revêtez-vous de toutes les armes de Dieu, afin de pouvoir tenir ferme contre les ruses du diable.",
    size: 9,
    words: [
      { word: "VERITE", label: "Vérité", ref: "Éphésiens 6:14", indice: "« Ayez à vos reins la ______ pour ceinture. »" },
      { word: "JUSTICE", label: "Justice", ref: "Éphésiens 6:14", indice: "« Revêtez la cuirasse de la ______. »" },
      { word: "BOUCLIER", label: "Bouclier", ref: "Éphésiens 6:16", indice: "« Prenez par-dessus tout cela le ______ de la foi. »" },
      { word: "CASQUE", label: "Casque", ref: "Éphésiens 6:17", indice: "« Prenez aussi le ______ du salut. »" },
      { word: "EPEE", label: "Épée", ref: "Éphésiens 6:17", indice: "« ...et l'______ de l'Esprit, qui est la parole de Dieu. »" },
      { word: "PRIERE", label: "Prière", ref: "Éphésiens 6:18", indice: "« Faites en tout temps par l'Esprit toutes sortes de ______. »" }
    ]
  },
  {
    id: "wg-titres",
    titre: "Les Titres de Jésus",
    ref: "Évangile de Jean",
    versetTheme: "Ces choses ont été écrites afin que vous croyiez que Jésus est le Christ, le Fils de Dieu.",
    size: 9,
    words: [
      { word: "BERGER", label: "Berger", ref: "Jean 10:11", indice: "« Je suis le bon ______. »" },
      { word: "LUMIERE", label: "Lumière", ref: "Jean 8:12", indice: "« Je suis la ______ du monde. »" },
      { word: "CHEMIN", label: "Chemin", ref: "Jean 14:6", indice: "« Je suis le ______, la vérité, et la vie. »" },
      { word: "AGNEAU", label: "Agneau", ref: "Jean 1:29", indice: "« Voici l'______ de Dieu, qui ôte le péché du monde. »" },
      { word: "PAIN", label: "Pain", ref: "Jean 6:35", indice: "« Je suis le ______ de vie. »" },
      { word: "ROCHER", label: "Rocher", ref: "1 Corinthiens 10:4", indice: "« ...et ce ______ était Christ. »" }
    ]
  },
  {
    id: "wg-temoins",
    titre: "Évangiles & Apôtres",
    ref: "Nouveau Testament",
    versetTheme: "Vous serez mes témoins à Jérusalem, dans toute la Judée, dans la Samarie, et jusqu'aux extrémités de la terre.",
    size: 9,
    words: [
      { word: "MATTHIEU", label: "Matthieu", ref: "Matthieu 9:9", indice: "Ancien publicain appelé par Jésus, auteur du premier Évangile." },
      { word: "MARC", label: "Marc", ref: "Marc 1:1", indice: "Auteur de l'Évangile le plus bref et dynamique." },
      { word: "LUC", label: "Luc", ref: "Colossiens 4:14", indice: "Le médecin bien-aimé, auteur d'un Évangile et des Actes." },
      { word: "JEAN", label: "Jean", ref: "Jean 21:24", indice: "Le disciple que Jésus aimait, auteur de l'Évangile et de l'Apocalypse." },
      { word: "PIERRE", label: "Pierre", ref: "Matthieu 16:16", indice: "Pêcheur de Galilée qui confessa : « Tu es le Christ, le Fils du Dieu vivant »." },
      { word: "PAUL", label: "Paul", ref: "Actes 13:9", indice: "Apôtre des nations, auteur de treize épîtres." }
    ]
  },
  {
    id: "wg-apoc",
    titre: "Églises d'Apocalypse",
    ref: "Apocalypse 2–3",
    versetTheme: "Que celui qui a des oreilles entende ce que l'Esprit dit aux Églises !",
    size: 9,
    words: [
      { word: "EPHESE", label: "Éphèse", ref: "Apocalypse 2:4", indice: "Église exhortée à retrouver son premier amour." },
      { word: "SMYRNE", label: "Smyrne", ref: "Apocalypse 2:10", indice: "« Sois fidèle jusqu'à la mort, et je te donnerai la couronne de vie. »" },
      { word: "PERGAME", label: "Pergame", ref: "Apocalypse 2:12", indice: "Église appelée à demeurer ferme là où est le trône de Satan." },
      { word: "SARDES", label: "Sardes", ref: "Apocalypse 3:2", indice: "« Sois vigilant, et affermis le reste qui est près de mourir. »" },
      { word: "LAODICEE", label: "Laodicée", ref: "Apocalypse 3:20", indice: "« Voici, je me tiens à la porte, et je frappe. »" }
    ]
  },
  {
    id: "wg-piliers",
    titre: "Piliers de la Grâce",
    ref: "Éphésiens 2:8",
    versetTheme: "Car c'est par la grâce que vous êtes sauvés, par le moyen de la foi.",
    size: 9,
    words: [
      { word: "GRACE", label: "Grâce", ref: "Éphésiens 2:8", indice: "Faveur imméritée par laquelle Dieu nous sauve." },
      { word: "SALUT", label: "Salut", ref: "Actes 4:12", indice: "« Il n'y a de ______ en aucun autre. »" },
      { word: "ALLIANCE", label: "Alliance", ref: "Luc 22:20", indice: "« Cette coupe est la nouvelle ______ en mon sang. »" },
      { word: "PARDON", label: "Pardon", ref: "Colossiens 1:14", indice: "« En qui nous avons la rédemption, la rémission (______) des péchés. »" },
      { word: "ESPOIR", label: "Espoir", ref: "Romains 15:13", indice: "Confiance vivante dans les promesses fidèles de Dieu." },
      { word: "LOUANGE", label: "Louange", ref: "Psaume 150:6", indice: "« Que tout ce qui respire loue l'Éternel ! »" }
    ]
  }
];

/* ============================================================================
   8. SOIRÉE D'ÉGLISE / CULTE FAMILIAL — Quiz en Équipes (Pass & Play / Projecteur)
   ============================================================================ */
export const CHURCH_TEAM_QUIZ_THEMES = [
  { id: "all", label: "📖 Toute la Bible (Mix complet)", description: "Mélange équilibré d'Écriture, discernement, prophéties et paraboles." },
  { id: "berean", label: "⚖️ Discernement des Béréens", description: "Vrai verset, mythe populaire ou verset déformé — idéal pour débattre ensemble !" },
  { id: "prophecy", label: "🔭 Prophéties & Messie", description: "Relier l'Ancien et le Nouveau Testament autour de Jésus-Christ." },
  { id: "quotes", label: "💬 Qui a dit cela ?", description: "Reconnaître les grandes paroles bibliques et leur contexte." },
  { id: "practical", label: "🛡️ Vie Chrétienne & Paraboles", description: "Appliquer la Parole face aux défis concrets du quotidien." }
];

export const DEFAULT_CHURCH_TEAMS = [
  { id: "team-1", name: "Équipe David", color: "#159447", emoji: "🌿" },
  { id: "team-2", name: "Équipe Esther", color: "#2563eb", emoji: "⭐" },
  { id: "team-3", name: "Équipe Pierre", color: "#d97706", emoji: "🔥" },
  { id: "team-4", name: "Équipe Paul", color: "#7c3aed", emoji: "🛡️" }
];

