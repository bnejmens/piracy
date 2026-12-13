# Always — suivi des migrations

Le fichier ledger.json reprend les sept migrations du 13 décembre 2026 dans l’ordre des versions Supabase. Deux anciens fichiers commencent par 20261213_03. Leur version Supabase complète fait foi. Les fichiers déjà déployés sont conservés sans renumérotation. Le fichier 00 documente la restriction des lectures RP déjà appliquée.

## Déploiement

1. Vérifier la dernière sauvegarde restaurable et les versions dans supabase_migrations.schema_migrations. Les scripts historiques de pending peuvent avoir déjà été exécutés. Ne pas les rejouer en bloc.
2. Préparer les évolutions avec une version horodatée unique. Séparer les ajouts compatibles des suppressions de droits lorsque le client doit changer.
3. Vérifier en environnement isolé les rôles visiteur, membre, administrateur, ainsi que deux personnages du même compte. Exécuter chaque fichier database/tests dans sa propre connexion. Les scripts terminent par ROLLBACK.
4. Déployer la migration validée, vérifier la version enregistrée puis ajouter son nom, son fichier et sa somme SHA-256 à ledger.json. Le calcul utilise le SQL UTF-8 en LF sans espaces extérieurs. Lancer npm test.
5. Pour revenir en arrière, restaurer le client compatible et appliquer une migration compensatrice ciblée. Maintenir les restrictions sur les emails et les RP. Ne jamais rétablir les lectures anonymes pour contourner une erreur du client.

## Stockage

Les portraits restent dans avatars. Les préfixes de compte des nouveaux fichiers sont contrôlés par les policies. Les animations restent au format d’origine. Le rapport reports/storage-review.sql ne liste que des statistiques. Vérifier les liens externes, les anciennes galeries, les URL encodées et les images intégrées aux textes avant de classer un objet comme inutilisé. Aucune suppression automatique.

Le bucket attachments est vide et bloqué par RLS. Le passer en privé par l’API Storage et tester les URL signées avant toute activation. Les limites de l’application et des policies ne remplacent pas les limites natives des buckets.

## Couverture

Le registre commence le 13 décembre et ne suffit pas à recréer une base vierge. Les tests de compilation ne se connectent jamais à la base de production. Les contrôles SQL et les essais avec deux comptes isolés restent séparés de la compilation.
