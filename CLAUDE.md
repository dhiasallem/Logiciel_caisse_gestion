# Projet — Logiciel de gestion de librairie

## Contexte
Logiciel de caisse et de gestion pour une librairie (fournitures de bureau, fournitures
scolaires, cadeaux). Poste unique. Données critiques : le carnet de crédit des clients.

## Stack technique
- **Base de données** : PostgreSQL 13+ (clés UUID, montants en NUMERIC(12,3) pour les millimes TND)
- **Back-end** : Node.js + Express, accès via la librairie `pg`. Code en ES Modules (`"type": "module"`).
- **Front-end** : React (créé avec Vite), appels à l'API en HTTP/REST.
- **Communication** : API REST entre le front et le back (routes `/api/...`).

## Structure du projet
```
backend/
  package.json
  .env              (non versionné — contient les identifiants PostgreSQL)
  src/
    db.js           (pool de connexions PostgreSQL)
    server.js       (serveur Express, montage des routes)
    routes/
      produits.js   (CRUD produits + recherche par code-barres)
      ventes.js     (vente en transaction atomique)
```

## Schéma de la base (8 tables)
- `utilisateur` (vendeur/gerant), `client`, `produit`, `facture`, `ligne_facture`,
  `paiement_credit`, `mouvement_stock`, `journal_audit`.
- Vues : `vue_solde_credit` (carnet de crédit), `vue_stock_alerte`, `vue_chiffre_affaires_jour`.
- Le fichier SQL complet et la documentation détaillée sont dans le projet (schema + documentation).

## Conventions à respecter impérativement
- **Toujours en français** : noms de variables métier, commentaires, messages d'erreur.
- **Transactions** : toute opération qui touche plusieurs tables (vente, paiement) doit être
  encadrée par BEGIN/COMMIT avec ROLLBACK en cas d'erreur. Une vente est atomique.
- **Stock** : pendant une vente, verrouiller la ligne produit avec `SELECT ... FOR UPDATE`
  pour empêcher la survente.
- **Suppression douce** : ne jamais faire de DELETE sur produit/client/utilisateur ;
  passer `actif = FALSE`.
- **Verrouillage optimiste** : les UPDATE sur produit/facture utilisent la colonne `version`.
- **Montants** : ne jamais calculer les totaux en JavaScript (risque d'arrondi) ;
  laisser PostgreSQL calculer via `sous_total` et les sommes SQL.
- **Sécurité** : mots de passe stockés en hash bcrypt, jamais en clair. Requêtes toujours
  paramétrées ($1, $2...) — jamais de concaténation de chaînes SQL.

## Modules restant à développer (ordre suggéré)
1. Routes clients & crédit (créer client, enregistrer un paiement, consulter `vue_solde_credit`)
2. Routes stock & rapports (alertes via `vue_stock_alerte`, indicateurs via `vue_chiffre_affaires_jour`)
3. Authentification (login vendeur/gérant, hash bcrypt, jetons JWT, rôles)
4. Front-end React (écran caisse, écran administration)
5. Impression des factures
6. Scripts de sauvegarde (pg_dump vers le cloud)

## Ce qu'il ne faut PAS faire
- Ne pas commiter le fichier `.env` (ajouter au `.gitignore`).
- Ne pas supprimer le bloc de réinitialisation du SQL sans prévenir (il efface les données).
- Ne pas introduire d'ORM lourd sans raison : on reste sur `pg` et du SQL clair.
