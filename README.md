# Librairie

Logiciel de caisse et de gestion pour une librairie de fournitures scolaires, fournitures de bureau et cadeaux.

## Stack

- **Backend** — Node.js + Express + PostgreSQL
- **Frontend** — React + Vite
- **Auth** — JWT + bcrypt

## Fonctionnalités

- Caisse avec scan code-barres (douchette USB ou caméra)
- Ventes comptant et à crédit avec carnet de crédit client
- Création et impression de factures et devis
- Gestion des produits, du stock et des alertes
- Tableau de bord avec courbe CA et rapport mensuel CSV
- Historique des ventes avec annulation et pagination
- Déconnexion automatique après 30 min d'inactivité
- Sauvegarde automatique PostgreSQL vers OneDrive (2×/jour)

## Installation

### Prérequis
- Node.js 20+
- PostgreSQL 13+

### 1. Cloner et configurer

```bash
git clone https://github.com/ton-compte/librairie-ons.git
cd librairie-ons
cp backend/.env.example backend/.env
# Éditer backend/.env avec vos identifiants PostgreSQL
```

### 2. Base de données

```bash
psql -U postgres -c "CREATE DATABASE librairie;"
psql -U postgres -d librairie -f backend/migrations/001_schema.sql
psql -U postgres -d librairie -f backend/migrations/002_devis.sql
psql -U postgres -d librairie -f backend/migrations/003_annulation_facture.sql
psql -U postgres -d librairie -f backend/migrations/004_facture_numero_sequentiel.sql
psql -U postgres -d librairie -f backend/migrations/005_index_performance.sql
node backend/creer-gerant.js
```

### 3. Démarrer

```bash
# Backend
cd backend && npm install && npm run dev

# Frontend (autre terminal)
cd frontend && npm install && npm run dev
```

Application disponible sur `http://localhost:5173`

## Déploiement Windows (production)

```powershell
# Sur votre machine — compiler en .exe
.\scripts\compiler-executable.ps1

# Sur le PC client — installation complète (en administrateur)
.\scripts\installer-client.ps1
```

L'application démarre automatiquement avec Windows et s'ouvre dans le navigateur.
