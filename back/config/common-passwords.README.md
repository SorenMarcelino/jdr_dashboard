# common-passwords.txt

Liste noire de la politique de mot de passe (`back/utils/passwordPolicy.mjs`) :
un nouveau mot de passe présent dans cette liste est refusé
(`PASSWORD_COMMON`). Elle ne s'applique qu'au choix d'un mot de passe
(`PATCH /auth/credentials`), jamais à la connexion.

## Pourquoi

- **NIST SP 800-63B-4** : le vérificateur doit comparer tout nouveau mot de
  passe à une liste de valeurs courantes, prévisibles ou compromises. La liste
  doit suffire à bloquer ce qu'un attaquant devinerait avant d'atteindre la
  limite de tentatives ; au-delà, sa taille apporte peu, les attaques en ligne
  étant freinées (ici : rate-limit par IP et par couple IP + pseudo).
- **OWASP ASVS 5.0, V6.2.4 (niveau 1)** : au moins les 3 000 mots de passe les
  plus courants qui respectent la politique.

La liste est locale : aucun mot de passe, même haché, ne quitte le serveur.

## Contenu

Une entrée par ligne, en minuscules et normalisée NFKC (la politique compare
de la même façon, donc toute variante de casse est aussi refusée). Ne sont
gardées que les entrées que la politique accepterait sans liste noire : 15 à
64 caractères, 72 octets au plus. Les plus courtes sont déjà refusées par la
longueur minimale.

Sont retirés les artefacts des listes brutes qui ne sont pas des mots de
passe : encodage `$HEX[…]` de hashcat, caractères de contrôle et caractère de
remplacement, mojibake `пїЅ`, sorties d'outil de scraping (`Найдено;n`),
empreintes hexadécimales.

| | |
|---|---|
| Entrées | 16 019 |
| Généré le | 2026-12-05 |
| Source | SecLists @ `66fffe1c4a2cd5318d6dd33259762717e9e2a09a` |

Fichiers sources (dossier `Passwords/Common-Credentials/`) :

- `Pwdb_top-1000000.txt`
- `xato-net-10-million-passwords-1000000.txt`
- `100k-most-used-passwords-NCSC.txt`

## Licence

Données extraites de [SecLists](https://github.com/danielmiessler/SecLists),
© Daniel Miessler et contributeurs, sous licence MIT.

## Régénérer

```bash
node back/scripts/build-common-passwords.mjs                 # commit épinglé ci-dessus
node back/scripts/build-common-passwords.mjs --ref <commit>  # mise à jour
```

Le script télécharge les listes, filtre, et écrit le fichier trié (sortie
identique pour un même commit). Pour une mise à jour : changer `DEFAULT_REF`
dans le script, régénérer, puis reporter le commit, la date et le nombre
d'entrées dans ce README.
