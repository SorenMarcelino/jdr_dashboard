// Le pseudo est l'identifiant de connexion (aucune adresse e-mail n'est
// stockée).
//
// - Connexion sensible à la casse : la recherche du login compare la valeur
//   exacte, « soren » ne connecte pas au compte « Soren ».
// - Unicité insensible à la casse : « Soren » et « soren » ne peuvent pas
//   coexister, sinon l'un pourrait se faire passer pour l'autre dans le chat
//   ou la liste des joueurs. Garantie par un index unique avec collation.
// - ASCII seulement, sans espace : écarte les sosies visuels (un « а »
//   cyrillique à la place d'un « a »).
export const USERNAME_REGEX = /^[A-Za-z0-9._-]{3,30}$/;
export const USERNAME_RULE_MESSAGE =
    "Le pseudo doit faire 3 à 30 caractères : lettres sans accent, chiffres, point, tiret ou tiret bas.";

// Collation de l'index unique : comparaison insensible à la casse.
export const USERNAME_COLLATION = { locale: "en", strength: 2 };

export const isValidUsername = (username) =>
    typeof username === "string" && USERNAME_REGEX.test(username);
