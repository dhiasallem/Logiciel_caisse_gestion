-- Migration 005 : index de performance sur les tables principales
-- A executer une seule fois : psql -U postgres -d librairie -f backend/migrations/005_index_performance.sql

-- Produit : recherche par code-barres et par categorie
CREATE INDEX IF NOT EXISTS idx_produit_code_barre ON produit(code_barre) WHERE code_barre IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_produit_categorie   ON produit(categorie);
CREATE INDEX IF NOT EXISTS idx_produit_actif       ON produit(actif);

-- Facture : tri chronologique (la requete la plus frequente de l'historique)
CREATE INDEX IF NOT EXISTS idx_facture_cree_le    ON facture(cree_le DESC);
CREATE INDEX IF NOT EXISTS idx_facture_client_id  ON facture(client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_facture_statut     ON facture(statut);
CREATE INDEX IF NOT EXISTS idx_facture_numero     ON facture(numero);

-- Ligne facture : jointure depuis facture
CREATE INDEX IF NOT EXISTS idx_ligne_facture_facture_id ON ligne_facture(facture_id);
CREATE INDEX IF NOT EXISTS idx_ligne_facture_produit_id ON ligne_facture(produit_id);

-- Client : recherche par nom
CREATE INDEX IF NOT EXISTS idx_client_nom   ON client(nom);
CREATE INDEX IF NOT EXISTS idx_client_actif ON client(actif);

-- Paiement credit : calcul du solde par client
CREATE INDEX IF NOT EXISTS idx_paiement_credit_client_id ON paiement_credit(client_id);

-- Mouvement stock : historique par produit (idx_mouvement_produit et idx_mouvement_date deja crees par le schema)
CREATE INDEX IF NOT EXISTS idx_mouvement_stock_produit_id ON mouvement_stock(produit_id);
CREATE INDEX IF NOT EXISTS idx_mouvement_stock_date       ON mouvement_stock(date_mouvement DESC);
