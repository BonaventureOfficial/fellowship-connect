# Migration progressive vers le Supabase personnel

## Gazzeta
- [ ] Ajouter j’aime définitifs, commentaires avec réponses, reposts et vues uniques après 3 secondes, réservés aux membres vérifiés ; appliquer à la base personnelle et vérifier connecté.
- [x] Ajouter l’onglet Gazzeta et la lecture des articles texte/photo.
- [x] Activer Photo et Texte dans Publier avec titre, chapeau, corps mis en forme et aperçu.
- [ ] Vérifier l’enregistrement sur la base personnelle et l’affichage après publication, sur téléphone et ordinateur.

- [x] Inventorier les fonctions existantes et les dépendances au service actuel.
- [ ] Obtenir l’export officiel de la source, comptes compris. Export prêt sur Drive ; blocage : nouvelle autorisation Google refusée, fichier inaccessible.
- [ ] Établir un accès sécurisé au projet de destination. Adresse publique confirmée ; blocage : aucun accès administrateur confirmé.
- [ ] Restaurer et comparer les données, identifiants, séquences, règles d’accès et fonctions.
- [ ] Transférer les fichiers des trois espaces de stockage, séparément de l’export de la base.
- [ ] Reconfigurer les connexions, emails et intégrations sur la destination.
- [ ] Tester la copie avec Cloudflare sans changer le site actuel.
- [ ] Organiser la synchronisation finale et une courte suspension des écritures si nécessaire.
- [ ] Basculer uniquement après les vérifications, conserver la source pour le retour arrière.

## Nouveaux uploads médias

## Polissage des Paramètres

- [x] Corriger et vérifier l’ouverture des huit miniatures avec le compte CEO à 320, 384 et 1280 px : panneau visible, focus déplacé, fermeture et absence de débordement.
- [ ] Vérifier la chaîne Lovable → GitHub → Cloudflare sans modifier le déploiement existant. Dernière publication Fellowship Connect confirmée : 2 novembre 2026 à 02:43 UTC. Blocages : statut Git Lovable non accessible à l’agent ; historique et déclencheurs Workers Builds refusés (HTTP 401), malgré les lectures Workers réussies. Vérifier le statut Git dans Lovable et la connexion dépôt/branche dans Cloudflare Builds avec l’utilisateur.

- [x] Organiser les fonctions en trois miniatures par ligne et corriger les débordements.
- [x] Remplacer les fonctions par les catégories demandées, avec saisie personnalisée. Tests des catégories exécutés avec succès.
- [x] Retirer la devise des paramètres conformément à la nouvelle présentation médiatique.

- [x] Router les nouveaux uploads de vidéos, réels et avatars vers le service média avec la session et conserver les anciens liens. Envoi réel d’une image neutre réussi.
- [ ] Router les portraits de vérification vers le service média. Blocage : le média test est lisible sans connexion (HTTP 206) ; conserver les portraits privés actuels jusqu’à un accès limité au propriétaire et aux admins.

## Présentation médiatique épurée
- [ ] Retirer la photo de groupe par défaut, les annonces et toutes les devises ; vérifier l’ouverture et la navigation.

## Profils et lisibilité de l’accueil
- [x] Ouvrir la fiche complète d’un auteur depuis sa photo sur l’accueil, comme dans la recherche ; profil réel vérifié sur téléphone avec photo, date d’adhésion et biographie.
- [x] Garder le nombre de j’aime visible en mode jour ; contraste et affichage vérifiés sur 30 vidéos, sans erreur navigateur.
## Corrections du 4 décembre 2026
- [x] Corriger le fichier des articles et les comparaisons de types du footer qui bloquent la compilation : build automatique OK.
- [x] Diagnostiquer les refus de session et renouveler les sessions expirantes avant envoi ; tests exécutés.
- [ ] Corriger la connexion de fellowship-media-api à la base personnelle : ses deux paramètres publics pointent toujours vers la source. Blocage : confirmation explicite de la modification du contrôle des sessions attendue ; ne pas modifier Cloudflare sans elle.
- [x] Ne plus remplacer les erreurs de lecture du profil par des listes vides ou de faux zéros ; rafraîchir les publications après envoi.
- [x] Vérifier les compteurs et l’historique dans une session réelle du compte principal : données conservées dans la destination et affichage confirmé par Bonaventure dans l’aperçu le 4 décembre 2026.
- [x] Vérifier les pages publiques et l’éditeur Photo/Texte sur téléphone : HTTP 200, aperçu affiché, aucun débordement ni erreur navigateur ; 12 tests réussis.
- [ ] Confirmer le nouveau déploiement Cloudflare et un envoi réel après correction du service média. Blocage : déploiement externe et autorisation du changement de service média attendus.
